from fastapi.middleware.cors import CORSMiddleware


class ScopedCORS:
    """Allow JSON POST only for email routes; keep existing price API read-only CORS."""
    def __init__(self, app, origins):
        self.read = CORSMiddleware(app, allow_origins=origins, allow_credentials=False,
                                  allow_methods=['GET'], allow_headers=['Accept'])
        self.email = CORSMiddleware(app, allow_origins=origins, allow_credentials=False,
                                   allow_methods=['GET', 'POST'], allow_headers=['Accept', 'Content-Type'])

    async def __call__(self, scope, receive, send):
        target = self.email if scope.get('path', '').startswith('/api/email/') else self.read
        await target(scope, receive, send)
