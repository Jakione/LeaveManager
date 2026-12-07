from flask import request
from flask_apscheduler import APScheduler
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from flask_login import LoginManager, current_user
from flask_mailman import Mail
from flask_migrate import Migrate
from flask_sqlalchemy import SQLAlchemy


def get_rate_limit_key() -> str:
    if current_user and getattr(current_user, "is_authenticated", False):
        return f"user:{current_user.get_id()}"
    return get_remote_address() or "127.0.0.1"


def get_login_email_rate_limit_key() -> str:
    data = request.get_json(silent=True)
    if isinstance(data, dict):
        raw_email = data.get("email")
        if isinstance(raw_email, str):
            normalized_email = raw_email.strip().lower()[:120]
            if normalized_email:
                return f"login-email:{normalized_email}"
    return f"login-ip:{get_remote_address() or '127.0.0.1'}"


db = SQLAlchemy()
migrate = Migrate()
login_manager = LoginManager()
cors = CORS()
mail = Mail()
scheduler = APScheduler()
limiter = Limiter(
    key_func=get_rate_limit_key,
    default_limits=["1000 per day", "60 per minute"],
    headers_enabled=True,
)


@limiter.request_filter
def exempt_cors_preflight() -> bool:
    return request.method == "OPTIONS"
