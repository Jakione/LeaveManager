from flask import Flask
from config import Config, _env_bool
from extensions import cors, db, limiter, login_manager, mail, migrate
from routes import register_blueprints
from services.scheduler_jobs import init_scheduler
from utils.cli import register_cli_commands
from utils.errors import register_error_handlers
from utils.security import (
    configure_proxy_fix,
    register_auth_loaders,
    register_security_hooks,
    validate_security_config,
)


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__)
    app.url_map.strict_slashes = False
    app.config.from_object(Config)

    if test_config:
        app.config.update(test_config)

    frontend_url, allowed_origin = validate_security_config(app)
    configure_proxy_fix(app)

    cors.init_app(
        app,
        origins=[allowed_origin] if allowed_origin else [frontend_url],
        supports_credentials=True,
        allow_headers=["Content-Type", "X-Requested-With"],
    )
    db.init_app(app)
    migrate.init_app(app, db)
    login_manager.init_app(app)
    register_auth_loaders(login_manager)
    limiter.init_app(app)
    mail.init_app(app)

    register_security_hooks(app, allowed_origin)
    register_error_handlers(app)
    register_blueprints(app)
    register_cli_commands(app)
    init_scheduler(app)

    return app


_DEBUG_ENABLED = _env_bool("FLASK_DEBUG", False)
app = create_app({"DEBUG": _DEBUG_ENABLED} if __name__ == "__main__" else None)


if __name__ == "__main__":
    app.run(debug=_DEBUG_ENABLED, port=8080)
