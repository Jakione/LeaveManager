import os
import sys
from flask import Flask, jsonify
from flask_limiter.errors import RateLimitExceeded
from config import Config
from extensions import cors, db, limiter, login_manager, mail, migrate, scheduler
from models import User
from routes import register_blueprints
from services.scheduler_jobs import register_scheduler_jobs
from utils.errors import ServiceError


@login_manager.user_loader
def load_user(user_id):
    try:
        return db.session.get(User, int(user_id))
    except (TypeError, ValueError):
        return None


@login_manager.unauthorized_handler
def unauthorized():
    return jsonify({"error": "Unauthorized"}), 401


def _should_start_scheduler(app: Flask) -> bool:
    if app.config.get("TESTING") or not app.config.get("SCHEDULER_ENABLED", True):
        return False

    caller = os.path.basename(sys.argv[0] or "")
    if caller in {"-c", "pytest", "py.test"} or "unittest" in sys.argv:
        return False

    if os.environ.get("FLASK_RUN_FROM_CLI") == "true" and "run" not in sys.argv[1:]:
        return False

    is_debug_mode = (
        app.debug
        or "--debug" in sys.argv[1:]
        or os.environ.get("FLASK_DEBUG", "").strip().lower() in {"1", "true"}
    )
    return not is_debug_mode or os.environ.get("WERKZEUG_RUN_MAIN") == "true"


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__)
    app.url_map.strict_slashes = False
    app.config.from_object(Config)

    if test_config:
        app.config.update(test_config)

    cors.init_app(app, origins=["http://localhost:5173"], supports_credentials=True)
    db.init_app(app)
    migrate.init_app(app, db)
    login_manager.init_app(app)
    limiter.init_app(app)
    mail.init_app(app)

    @app.errorhandler(ServiceError)
    def handle_service_error(err: ServiceError):
        return jsonify({"error": err.message}), err.status_code

    @app.errorhandler(RateLimitExceeded)
    def handle_rate_limit_exceeded(err: RateLimitExceeded):
        return (
            jsonify(
                {
                    "error": "Troppe richieste ravvicinate. Attendi qualche istante e riprova.",
                    "limit": err.description,
                }
            ),
            429,
        )

    register_blueprints(app)

    if not scheduler.running:
        scheduler.init_app(app)
        register_scheduler_jobs()
        if _should_start_scheduler(app):
            scheduler.start()
    else:
        scheduler.app = app

    return app


app = create_app({"DEBUG": True} if __name__ == "__main__" else None)


if __name__ == "__main__":
    app.run(debug=True, port=8080)