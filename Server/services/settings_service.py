from datetime import datetime, timezone
from extensions import db
from models import AppSettings
from utils.errors import ValidationError


def get_settings() -> dict:
    return AppSettings.get_solo().to_dict()


def is_requests_enabled() -> bool:
    return bool(AppSettings.get_solo().requests_enabled)


def update_settings(data) -> dict:
    if not isinstance(data, dict):
        raise ValidationError("Invalid JSON payload")

    raw_enabled = data.get("requestsEnabled")
    if not isinstance(raw_enabled, bool):
        raise ValidationError("requestsEnabled must be a boolean")

    settings = AppSettings.get_solo()
    settings.requests_enabled = raw_enabled
    settings.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    return settings.to_dict()
