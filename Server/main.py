import os
from flask import Flask, jsonify
from flask_limiter.errors import RateLimitExceeded
from extensions import cors, db, limiter, login_manager, migrate
from models import User
from routes import register_blueprints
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


def create_app(test_config: dict | None = None) -> Flask:
    app = Flask(__name__)
    app.url_map.strict_slashes = False

    app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get(
        "DATABASE_URL",
        "postgresql://leavemanager_user:LeaveMenager2026@localhost/leavemanager",
    )
    app.config["SECRET_KEY"] = os.environ.get("SECRET_KEY", "My-dev-very-strong-key")
    app.config["RATELIMIT_STORAGE_URI"] = os.environ.get(
        "RATELIMIT_STORAGE_URI", "memory://"
    )

    if test_config:
        app.config.update(test_config)

    cors.init_app(app, origins=["http://localhost:5173"], supports_credentials=True)
    db.init_app(app)
    migrate.init_app(app, db)
    login_manager.init_app(app)
    limiter.init_app(app)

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
    return app


app = create_app()


if __name__ == "__main__":
    app.run(debug=True, port=8080)