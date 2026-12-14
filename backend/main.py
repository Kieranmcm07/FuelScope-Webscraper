import asyncio
from contextlib import asynccontextmanager, suppress
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse
from fastapi.exceptions import RequestValidationError

from .config import ROOT, Settings
from .database import Database
from .demo import seed
from .geocoding import Geocoder
from .models import Fuel
from .service import SyncService
from .browsing import viewport_result
from .heatmap import PriceGrid
from .journey import JourneyIndex
from .statistics import UKStatistics
from .email_alerts import EmailSettings, EmailAlerts, BrevoDelivery, router as email_router


class EmailBodyLimit:
    """Bound JSON before parsing, including when the client streams the request."""
    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope['type']!='http' or scope['method']!='POST' or not scope['path'].startswith('/api/email/'):
            return await self.app(scope,receive,send)
        remaining = 8192
        async def limited():
            nonlocal remaining
            event = await receive()
            remaining -= len(event.get('body',b''))
            if remaining < 0:
                raise HTTPException(413,'Request too large.')
            return event
        await self.app(scope,limited,send)


def create_app(settings=None, email_settings=None):
    settings = settings or Settings.from_env()
    email_settings = email_settings or EmailSettings.from_env()

    @asynccontextmanager
    async def lifespan(app):
        db = Database(settings.data_dir / f'{settings.mode}.sqlite3')
        if settings.mode == 'demo':
            await asyncio.to_thread(seed, db)
        async with httpx.AsyncClient(timeout=30, headers={'User-Agent': 'FuelScope/1.0 (local UK fuel comparison)'}) as client:
            service = SyncService(db, settings, client)
            app.state.db, app.state.service = db, service
            app.state.statistics = UKStatistics(db)
            app.state.heatmap = PriceGrid(db)
            app.state.journey = JourneyIndex(db)
            app.state.geocoder = Geocoder(db, settings, client)
            app.state.email_config, app.state.fuel_mode = email_settings, settings.mode
            app.state.email_alerts = EmailAlerts(db, email_settings, BrevoDelivery(client, email_settings))
            task = asyncio.create_task(service.run()) if settings.mode == 'live' and settings.sync_enabled else None
            email_task = asyncio.create_task(app.state.email_alerts.run()) if settings.mode == 'live' and settings.sync_enabled and email_settings.enabled else None
            try:
                yield
            finally:
                if email_task:
                    email_task.cancel()
                    with suppress(asyncio.CancelledError):
                        await email_task
                if task:
                    service.stopping = True
                    # Let an in-flight regular collection finish before cancellation.
                    # Idle collectors still stop immediately, without another fetch.
                    if service.refreshing:
                        deadline = asyncio.get_running_loop().time() + 45
                        while service.refreshing and not task.done() and asyncio.get_running_loop().time() < deadline:
                            await asyncio.sleep(0.1)
                    task.cancel()
                    with suppress(asyncio.CancelledError):
                        await task

    app = FastAPI(title='FuelScope', version='1.0.0', lifespan=lifespan)
    app.include_router(email_router)
    app.add_middleware(EmailBodyLimit)

    @app.exception_handler(RequestValidationError)
    async def invalid_input(request, exc):
        # Validation errors may contain submitted addresses, tokens or entire bodies.
        return JSONResponse({'detail':'Check the supplied fields and try again.'},status_code=422)

    if settings.cors_origins:
        from .cors import ScopedCORS
        app.add_middleware(ScopedCORS, origins=list(settings.cors_origins))

    @app.middleware('http')
    async def response_headers(request, call_next):
        response = await call_next(request)
        if request.url.path.startswith('/api/'):
            response.headers['Cache-Control'] = 'no-store'
            response.headers['Content-Security-Policy'] = "default-src 'none'; frame-ancestors 'none'; base-uri 'none'"
        response.headers['X-Frame-Options'] = 'DENY'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        return response

    @app.get('/api/status')
    def status():
        return app.state.service.status()

    @app.get('/api/statistics/uk')
    def uk_statistics(view: Literal['board', 'market'] | None = None):
        return {**app.state.statistics.get(view), 'mode': settings.mode}

    @app.get('/api/stations')
    def stations(lat: float | None = Query(None, ge=49, le=61), lon: float | None = Query(None, ge=-9, le=3),
                 radius: float = Query(5, ge=1, le=50), fuel: Fuel = 'E10',
                 sort: Literal['price', 'distance'] = 'price', ids: str | None = Query(None, max_length=20000)):
        if (lat is None) != (lon is None):
            raise HTTPException(422, 'Supply both latitude and longitude, or neither for saved stations.')
        if lat is None and ids is None:
            raise HTTPException(422, 'Use viewport browsing when no search area is selected.')
        found, scope = app.state.db.search(lat, lon, radius, fuel, sort,
                                          ids=set(ids.split(',')) if ids is not None else None, with_scope=True)
        cheapest = min(found, key=lambda s: s['price']) if found else None
        return {'stations': found, 'count': len(found), 'average': round(sum(s['price'] for s in found)/len(found), 2) if found else None,
                'cheapest': cheapest, 'status': app.state.service.status(), 'scope': scope,
                'attribution': 'Source: UK Government Fuel Finder. Contains public sector information licensed under the Open Government Licence v3.0.',
                'licence_url': 'https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/',
                'discrepancy_url': 'https://www.fuel-finder.service.gov.uk/motorist/price-report'}

    @app.get('/api/journey/stations')
    def journey_stations(request: Request, fuel: Fuel):
        encodings = request.headers.get('accept-encoding', '').lower().split(',')
        return app.state.journey.response(fuel, any(e.strip() == 'gzip' for e in encodings))

    @app.get('/api/heatmap')
    def heatmap(south: float = Query(48, ge=48, le=63), west: float = Query(-13, ge=-13, le=6),
                north: float = Query(63, ge=48, le=63), east: float = Query(6, ge=-13, le=6),
                zoom: int = Query(5, ge=4, le=19), fuel: Fuel = 'E10'):
        if south >= north or west >= east:
            raise HTTPException(422, 'Invalid map bounds.')
        # Status can change even when prices are retained. Retry a publication race once.
        for _ in range(2):
            view = app.state.heatmap.view(fuel, south, west, north, east, zoom)
            status = app.state.service.status()
            if view['last_success'] == status['last_success']:
                return {**view, 'mode': status['mode'], 'stale': status['stale'],
                        'retained': bool(status['error'] or status['recent_failures'])}
        raise HTTPException(503, 'Price snapshot changed. Please retry.')

    @app.get('/api/heatmap/stations')
    def heatmap_stations(fuel: Fuel, level: int = Query(..., ge=6, le=15),
                         x: int = Query(..., ge=0, le=32767), y: int = Query(..., ge=0, le=32767),
                         revision: str = Query(..., min_length=1, max_length=64), offset: int = Query(0, ge=0, le=100000)):
        if x >= 1 << level or y >= 1 << level:
            raise HTTPException(422, 'Invalid cell.')
        page = app.state.heatmap.page(fuel, level, x, y, revision, offset)
        if page is None:
            raise HTTPException(409, 'Prices have refreshed. Reopen this area.')
        return page

    @app.get('/api/browse')
    def browse(south: float = Query(49, ge=48, le=63), west: float = Query(-9, ge=-13, le=6),
               north: float = Query(61, ge=48, le=63), east: float = Query(3, ge=-13, le=6),
               zoom: int = Query(5, ge=4, le=19), fuel: Fuel = 'E10'):
        if south >= north or west >= east:
            raise HTTPException(422, 'Invalid map bounds.')
        return {**viewport_result(app.state.db, fuel, south, west, north, east, zoom), 'status': app.state.service.status()}

    @app.get('/api/stations/{station_id}/history')
    def history(station_id: str, fuel: Fuel = 'E10', days: int = Query(30, ge=1, le=365)):
        return {'mode': settings.mode, 'points': app.state.db.history(station_id, fuel, days)}

    @app.get('/api/search')
    async def search(q: str = Query(min_length=2, max_length=120)):
        try:
            return {'results': await app.state.geocoder.search(q)}
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            raise HTTPException(503, 'Location search is temporarily unavailable. Try a major city or try again later.') from None

    dist = ROOT / 'frontend' / 'dist'
    if (dist / 'index.html').exists():
        app.mount('/assets', StaticFiles(directory=dist / 'assets'), name='assets')

        @app.get('/favicon.svg', include_in_schema=False)
        def favicon():
            return FileResponse(dist / 'favicon.svg')

        @app.get('/sw.js', include_in_schema=False)
        def service_worker():
            return FileResponse(dist / 'sw.js', media_type='text/javascript', headers={'Cache-Control': 'no-cache'})

        @app.get('/', include_in_schema=False)
        def index():
            return FileResponse(dist / 'index.html')
    return app


app = create_app()
