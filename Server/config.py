import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env", override=True)

# Evita errori oauthlib se Google restituisce scope aggiuntivi (es. 'openid') o in ordine diverso
os.environ.setdefault("OAUTHLIB_RELAX_TOKEN_SCOPE", "1")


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
