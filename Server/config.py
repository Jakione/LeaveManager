import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env", override=True)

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


class Config:
    SQLALCHEMY_DATABASE_URI = os.environ.get(
        "DATABASE_URL",
        "postgresql://leavemanager_user:LeaveMenager2026@localhost/leavemanager",
    )
    SECRET_KEY = os.environ.get("SECRET_KEY", "My-dev-very-strong-key")
    RATELIMIT_STORAGE_URI = os.environ.get("RATELIMIT_STORAGE_URI", "memory://")

    GOOGLE_CLIENT_ID = os.environ.get("GOOGLE_CLIENT_ID")
    GOOGLE_CLIENT_SECRET = os.environ.get("GOOGLE_CLIENT_SECRET")
    GOOGLE_REDIRECT_URI = os.environ.get(
        "GOOGLE_REDIRECT_URI",
        "http://localhost:8080/api/google/callback",
    )
    FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173")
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

