import os
from dataclasses import dataclass, field
from pathlib import Path
from urllib.parse import urlsplit

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent.parent


@dataclass(frozen=True)
class Settings:
    mode: str = "demo"
    client_id: str = field(default="", repr=False)
    client_secret: str = field(default="", repr=False)
    base_url: str = "https://www.fuel-finder.service.gov.uk"
    refresh_seconds: int = 300
    data_dir: Path = ROOT / "data"
    geocoder_url: str = "https://api.postcodes.io"
    tile_url: str = "https://tile.openstreetmap.org/{z}/{x}/{y}.png"
    sync_enabled: bool = True
    cors_origins: tuple[str, ...] = ()
    configuration_notice: str | None = field(default=None, init=False)

    def __post_init__(self):
        for origin in self.cors_origins:
            parsed = urlsplit(origin)
            local = parsed.hostname in {'localhost', '127.0.0.1', '::1'}
            if not parsed.hostname or parsed.username or parsed.password or parsed.path or parsed.query or parsed.fragment or (parsed.scheme != 'https' and not (parsed.scheme == 'http' and local)):
                raise ValueError('CORS_ORIGINS must contain exact HTTPS origins without paths or wildcards; HTTP is allowed only for localhost')
            if '*' in origin:
                raise ValueError('Wildcard CORS origins are not allowed')
        if isinstance(self.refresh_seconds, bool) or not isinstance(self.refresh_seconds, int) or self.refresh_seconds <= 0:
            raise ValueError('REFRESH_SECONDS must be a positive whole number of seconds')
        if self.refresh_seconds > 300:
            object.__setattr__(self, 'configuration_notice',
                'The configured refresh interval exceeds five minutes. FuelScope uses 300 seconds; your .env file is unchanged.')
            object.__setattr__(self, 'refresh_seconds', 300)
        # Credentials must only be sent to the documented official production host.
        if self.base_url != 'https://www.fuel-finder.service.gov.uk':
            raise ValueError('FUEL_FINDER_BASE_URL must use the verified official production URL')

    @classmethod
    def from_env(cls):
        load_dotenv(ROOT / ".env")
        mode = os.getenv("FUEL_MODE", "auto").lower()
        cid = os.getenv("FUEL_FINDER_CLIENT_ID", "").strip()
        secret = os.getenv("FUEL_FINDER_CLIENT_SECRET", "").strip()
        if mode not in {"auto", "demo", "live"}:
            raise ValueError("FUEL_MODE must be auto, demo or live")
        if mode == "auto":
            mode = "live" if cid or secret else "demo"
        if mode == "live" and not (cid and secret):
            raise ValueError("Live mode requires both Fuel Finder credentials")
        base = os.getenv("FUEL_FINDER_BASE_URL", cls.base_url).rstrip("/")
        try:
            interval = int(os.getenv('REFRESH_SECONDS', '300'))
        except ValueError:
            raise ValueError('REFRESH_SECONDS must be a positive whole number of seconds') from None
        return cls(mode, cid, secret, base, interval,
                   ROOT / os.getenv("DATA_DIR", "data"),
                   os.getenv("GEOCODER_URL", cls.geocoder_url).rstrip("/"),
                   os.getenv("MAP_TILE_URL", cls.tile_url),
                   os.getenv('SYNC_ENABLED', 'true').lower() not in {'false', '0', 'no'},
                   tuple(origin.strip().rstrip('/') for origin in os.getenv('CORS_ORIGINS', '').split(',') if origin.strip()))
