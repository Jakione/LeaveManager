from datetime import timedelta
import os
from pathlib import Path
from urllib.parse import urlparse
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")

# Evita errori oauthlib se Google restituisce scope aggiuntivi (es. 'openid') o in ordine diverso
os.environ.setdefault("OAUTHLIB_RELAX_TOKEN_SCOPE", "1")


def _env_bool(name: str, default: bool = False) -> bool:
    raw = os.environ.get(name)
    if raw is None:
        return default
    return raw.strip().lower() in {"1", "true", "yes", "on"}


def _env_int(name: str, default: int) -> int:
    raw = os.environ.get(name)
    if raw is None or not raw.strip():
        return default
    try:
        return int(raw.strip())
    except ValueError:
        return default


def is_local_url(url: str | None) -> bool:
    if not url:
        return False
    hostname = (urlparse(url).hostname or "").lower()
    return hostname in {"localhost", "127.0.0.1", "::1"}


_FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173")
_GOOGLE_REDIRECT_URI = os.environ.get(
    "GOOGLE_REDIRECT_URI",
    "http://localhost:8080/api/google/callback",
)
_IS_HTTPS = _FRONTEND_URL.strip().lower().startswith("https://")

# Disabilita automaticamente OAUTHLIB_INSECURE_TRANSPORT fuori da localhost per obbligare HTTPS in produzione
if not (is_local_url(_FRONTEND_URL) and is_local_url(_GOOGLE_REDIRECT_URI)):
    os.environ.pop("OAUTHLIB_INSECURE_TRANSPORT", None)


class Config:
    SQLALCHEMY_DATABASE_URI = os.environ.get("DATABASE_URL")
    SECRET_KEY = os.environ.get("SECRET_KEY")
    RATELIMIT_STORAGE_URI = os.environ.get("RATELIMIT_STORAGE_URI", "memory://")
    ALLOW_IN_MEMORY_RATELIMIT = _env_bool("ALLOW_IN_MEMORY_RATELIMIT", False)
    TRUSTED_PROXY_COUNT = _env_int("TRUSTED_PROXY_COUNT", 0)
    CONTENT_SECURITY_POLICY = (os.environ.get("CONTENT_SECURITY_POLICY") or "").strip() or None
    MAX_CONTENT_LENGTH = _env_int("MAX_CONTENT_LENGTH", 64 * 1024)

    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = os.environ.get("SESSION_COOKIE_SAMESITE", "Lax")
    SESSION_COOKIE_SECURE = _env_bool("SESSION_COOKIE_SECURE", _IS_HTTPS)
    PERMANENT_SESSION_LIFETIME = timedelta(
        hours=_env_int("SESSION_LIFETIME_HOURS", 12)
    )

    REMEMBER_COOKIE_HTTPONLY = True
    REMEMBER_COOKIE_SAMESITE = os.environ.get("REMEMBER_COOKIE_SAMESITE", "Lax")
    REMEMBER_COOKIE_SECURE = _env_bool("REMEMBER_COOKIE_SECURE", _IS_HTTPS)
    REMEMBER_COOKIE_DURATION = timedelta(
        days=_env_int("REMEMBER_COOKIE_DAYS", 14)
    )

    GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID")
    GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET")
    GOOGLE_REDIRECT_URI = _GOOGLE_REDIRECT_URI
    FRONTEND_URL = _FRONTEND_URL
    FERNET_KEY = os.environ.get("FERNET_KEY")

    MAIL_ENABLED = _env_bool("MAIL_ENABLED", False)
    MAIL_BACKEND = os.environ.get("MAIL_BACKEND") or "smtp"
    MAIL_SERVER = os.environ.get("MAIL_SERVER", "localhost")
    MAIL_PORT = _env_int("MAIL_PORT", 1025)
    MAIL_USE_TLS = _env_bool("MAIL_USE_TLS", False)
    MAIL_USE_SSL = _env_bool("MAIL_USE_SSL", False)
    MAIL_USERNAME = os.environ.get("MAIL_USERNAME") or None
    MAIL_PASSWORD = os.environ.get("MAIL_PASSWORD") or None
    MAIL_DEFAULT_SENDER = os.environ.get(
        "MAIL_DEFAULT_SENDER",
        "LeaveManager <noreply@leavemanager.local>",
    )
    MAIL_TIMEOUT = _env_int("MAIL_TIMEOUT", 10)

    SCHEDULER_API_ENABLED = False
    SCHEDULER_TIMEZONE = os.environ.get("SCHEDULER_TIMEZONE", "Europe/Rome")
    SCHEDULER_ENABLED = _env_bool("SCHEDULER_ENABLED", True)

