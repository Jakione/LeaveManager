import os
from urllib.parse import urlparse
from flask import Flask, jsonify, request
from flask_login import LoginManager, current_user
from werkzeug.middleware.proxy_fix import ProxyFix
from config import is_local_url
from extensions import db
from models import User
from utils.errors import ForbiddenError

MUTATING_HTTP_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})
KNOWN_INSECURE_SECRET_KEYS = frozenset({"My-dev-very-strong-key"})
MIN_SECRET_KEY_LENGTH = 32
API_CONTENT_SECURITY_POLICY = (
    "default-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"
)
DEFAULT_CONTENT_SECURITY_POLICY = (
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; "
    "img-src 'self' data:; font-src 'self' data:; connect-src 'self'; "
    "object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
)
PASSWORD_CHANGE_ALLOWED_ENDPOINTS = frozenset(
    {
        "auth.me",
        "auth.logout",
        "auth.login",
        "users.change_my_password",
    }
)


def extract_origin_from_url(raw_url: str | None) -> str:
    if not raw_url:
        return ""
    parsed = urlparse(raw_url.strip())
    if not parsed.scheme or not parsed.netloc:
        return ""
    return f"{parsed.scheme.lower()}://{parsed.netloc.lower()}"


def validate_security_config(app: Flask) -> tuple[str, str]:
    secret_key = (app.config.get("SECRET_KEY") or "").strip()
    if not secret_key:
        raise RuntimeError(
            "SECRET_KEY non configurata: impostala nelle variabili d'ambiente o in Server/.env."
        )
    if secret_key in KNOWN_INSECURE_SECRET_KEYS:
        raise RuntimeError(
            "SECRET_KEY non sicura: sostituisci la chiave predefinita con una segreta casuale in Server/.env."
        )
    if not app.config.get("TESTING") and len(secret_key) < MIN_SECRET_KEY_LENGTH:
        raise RuntimeError(
            f"SECRET_KEY troppo corta: usa almeno {MIN_SECRET_KEY_LENGTH} caratteri casuali in Server/.env."
        )

    db_uri = (app.config.get("SQLALCHEMY_DATABASE_URI") or "").strip()
    if not db_uri:
        raise RuntimeError(
            "DATABASE_URL non configurata: impostala nelle variabili d'ambiente o in Server/.env."
        )

    frontend_url = (
        app.config.get("FRONTEND_URL") or "http://localhost:5173"
    ).strip().rstrip("/")
    allowed_origin = extract_origin_from_url(frontend_url)
    redirect_uri = app.config.get("GOOGLE_REDIRECT_URI")

    is_local_env = is_local_url(frontend_url) and is_local_url(redirect_uri)
    if not is_local_env:
        os.environ.pop("OAUTHLIB_INSECURE_TRANSPORT", None)
        ratelimit_uri = (
            app.config.get("RATELIMIT_STORAGE_URI") or "memory://"
        ).strip().lower()
        if (
            not app.config.get("TESTING")
            and not app.debug
            and ratelimit_uri.startswith("memory://")
            and not app.config.get("ALLOW_IN_MEMORY_RATELIMIT", False)
        ):
            raise RuntimeError(
                "In produzione configura RATELIMIT_STORAGE_URI su Redis (es. redis://localhost:6379/0) "
                "per condividere il rate limit tra i worker, oppure imposta ALLOW_IN_MEMORY_RATELIMIT=true "
                "solo in caso di singolo processo."
            )

    return frontend_url, allowed_origin


def configure_proxy_fix(app: Flask) -> None:
    raw_count = app.config.get("TRUSTED_PROXY_COUNT", 0)
    try:
        trusted_proxies = int(raw_count or 0)
    except (TypeError, ValueError) as exc:
        raise RuntimeError(
            "TRUSTED_PROXY_COUNT deve essere un intero maggiore o uguale a 0."
        ) from exc

    if trusted_proxies < 0:
        raise RuntimeError(
            "TRUSTED_PROXY_COUNT non può essere negativo."
        )

    if trusted_proxies > 0:
        app.wsgi_app = ProxyFix(  # type: ignore[assignment]
            app.wsgi_app,
            x_for=trusted_proxies,
            x_proto=trusted_proxies,
            x_host=trusted_proxies,
            x_port=trusted_proxies,
            x_prefix=trusted_proxies,
        )


def register_auth_loaders(login_manager: LoginManager) -> None:
    @login_manager.user_loader
    def load_user(raw_user_id):
        if raw_user_id is None:
            return None
        parts = str(raw_user_id).split(":", 1)
        try:
            user_id = int(parts[0])
            token_version = int(parts[1]) if len(parts) == 2 else 1
        except (TypeError, ValueError):
            return None

        user = db.session.get(User, user_id)
        if user is None:
            return None
        if (getattr(user, "session_version", 1) or 1) != token_version:
            return None
        return user

    @login_manager.unauthorized_handler
    def unauthorized():
        return jsonify({"error": "Unauthorized"}), 401


def register_security_hooks(app: Flask, allowed_origin: str) -> None:
    @app.before_request
    def enforce_csrf_and_password_policy():
        if request.method == "OPTIONS":
            return None

        if request.method in MUTATING_HTTP_METHODS and request.path.startswith("/api/"):
            origin = extract_origin_from_url(request.headers.get("Origin"))
            referer_origin = extract_origin_from_url(request.headers.get("Referer"))

            if origin and allowed_origin and origin != allowed_origin:
                raise ForbiddenError("Richiesta bloccata: origine non autorizzata (CSRF).")
            if (
                not origin
                and referer_origin
                and allowed_origin
                and referer_origin != allowed_origin
            ):
                raise ForbiddenError("Richiesta bloccata: referer non autorizzato (CSRF).")

            has_safe_ajax_signal = (
                request.is_json
                or request.headers.get("X-Requested-With") == "XMLHttpRequest"
            )
            if not has_safe_ajax_signal:
                raise ForbiddenError(
                    "Richiesta bloccata: header di sicurezza CSRF mancante."
                )

        if (
            current_user.is_authenticated
            and getattr(current_user, "must_change_password", False)
            and request.endpoint not in PASSWORD_CHANGE_ALLOWED_ENDPOINTS
        ):
            return (
                jsonify(
                    {
                        "error": "Devi cambiare la password temporanea prima di continuare.",
                        "code": "PASSWORD_CHANGE_REQUIRED",
                    }
                ),
                403,
            )

        return None

    @app.after_request
    def apply_security_headers(response):
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault(
            "Referrer-Policy", "strict-origin-when-cross-origin"
        )
        custom_csp = app.config.get("CONTENT_SECURITY_POLICY")
        if custom_csp:
            csp_value = custom_csp
        elif request.path.startswith("/api/"):
            csp_value = API_CONTENT_SECURITY_POLICY
        else:
            csp_value = DEFAULT_CONTENT_SECURITY_POLICY
        response.headers.setdefault("Content-Security-Policy", csp_value)

        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = (
                "no-store, no-cache, must-revalidate, private"
            )
            response.headers["Pragma"] = "no-cache"
        return response
