import asyncio
from contextlib import asynccontextmanager, suppress
from typing import Literal

import httpx
from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware

from .config import ROOT, Settings
from .database import Database
from .demo import seed
from .geocoding import Geocoder
from .models import Fuel
from .service import SyncService
from .browsing import viewport_result
from .statistics import UKStatistics


def create_app(settings=None):
    settings = settings or Settings.from_env()

    @asynccontextmanager
    async def lifespan(app):
        db = Database(settings.data_dir / f'{settings.mode}.sqlite3')
        if settings.mode == 'demo':
            await asyncio.to_thread(seed, db)
        async with httpx.AsyncClient(timeout=30, headers={'User-Agent': 'FuelScope/1.0 (local UK fuel comparison)'}) as client:
            service = SyncService(db, settings, client)
            app.state.db, app.state.service = db, service
            app.state.statistics = UKStatistics(db)
            app.state.geocoder = Geocoder(db, settings, client)
            task = asyncio.create_task(service.run()) if settings.mode == 'live' and settings.sync_enabled else None
            try:
                yield
            finally:
                if task:
                    task.cancel()
                    with suppress(asyncio.CancelledError):
                        await task

    app = FastAPI(title='FuelScope', version='1.0.0', lifespan=lifespan)
    if settings.cors_origins:
        app.add_middleware(CORSMiddleware, allow_origins=list(settings.cors_origins),
                           allow_credentials=False, allow_methods=['GET'], allow_headers=['Accept'])

    @app.middleware('http')
    async def response_headers(request, call_next):
        response = await call_next(request)
        if request.url.path.startswith('/api/'):
            response.headers['Cache-Control'] = 'no-store'
        response.headers['X-Content-Type-Options'] = 'nosniff'
        response.headers['Referrer-Policy'] = 'strict-origin-when-cross-origin'
        return response

    @app.get('/api/status')
    def status():
        return app.state.service.status()

    @app.get('/api/statistics/uk')
    def uk_statistics():
        return {**app.state.statistics.get(), 'mode': settings.mode}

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
