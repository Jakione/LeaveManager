from datetime import datetime, timezone
from extensions import db
from models import AppSettings
from utils.errors import ValidationError


def get_settings() -> dict:
    return AppSettings.get_solo().to_dict()


def is_requests_enabled() -> bool:
    return bool(AppSettings.get_solo().requests_enabled)


def update_settings(data) -> dict:
    if not isinstance(data, dict) or not data:
        raise ValidationError("Invalid JSON payload")

    settings = AppSettings.get_solo()

    if "requestsEnabled" in data:
        if not isinstance(data["requestsEnabled"], bool):
            raise ValidationError("requestsEnabled must be a boolean")
        settings.requests_enabled = data["requestsEnabled"]

    if "autoApproveEnabled" in data:
        if not isinstance(data["autoApproveEnabled"], bool):
            raise ValidationError("autoApproveEnabled must be a boolean")
        settings.auto_approve_enabled = data["autoApproveEnabled"]

    if "autoApproveDays" in data:
        days = data["autoApproveDays"]
        if isinstance(days, bool) or not isinstance(days, int) or not (1 <= days <= 365):
            raise ValidationError("autoApproveDays must be an integer between 1 and 365")
        settings.auto_approve_days = days

    settings.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    return settings.to_dict()
