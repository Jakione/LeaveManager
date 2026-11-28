from routes.auth import auth_bp
from routes.events import events_bp
from routes.google import google_bp
from routes.requests import requests_bp
from routes.settings import settings_bp
from routes.users import users_bp

ALL_BLUEPRINTS = (
    auth_bp,
    users_bp,
    events_bp,
    requests_bp,
    settings_bp,
    google_bp,
)


def register_blueprints(app) -> None:
    for blueprint in ALL_BLUEPRINTS:
        app.register_blueprint(blueprint)
