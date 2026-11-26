from datetime import date
from models import VALID_EVENT_TYPES
from utils.errors import ValidationError


def parse_event_payload(data) -> dict:
    if not isinstance(data, dict):
        raise ValidationError("Invalid JSON payload")

    raw_title = data.get("title")
    title = raw_title.strip() if isinstance(raw_title, str) else ""
    if not title:
        raise ValidationError("Title is required")
    if len(title) > 200:
        raise ValidationError("Title must be 200 characters or fewer")

    raw_start = data.get("startDate")
    raw_end = data.get("endDate")
    if not isinstance(raw_start, str) or not isinstance(raw_end, str):
        raise ValidationError("startDate and endDate must be ISO date strings (YYYY-MM-DD)")

    try:
        start_date = date.fromisoformat(raw_start.strip())
        end_date = date.fromisoformat(raw_end.strip())
    except ValueError as exc:
        raise ValidationError(
            "startDate and endDate must be valid ISO dates (YYYY-MM-DD)"
        ) from exc

    if end_date < start_date:
        raise ValidationError("endDate cannot be earlier than startDate")

    raw_event_type = data.get("eventType")
    if raw_event_type is None or raw_event_type == "":
        event_type = "ferie"
    elif isinstance(raw_event_type, str):
        event_type = raw_event_type.strip().lower()
    else:
        raise ValidationError("eventType must be 'ferie', 'permesso', or 'malattia'")

    if event_type not in VALID_EVENT_TYPES:
        raise ValidationError("eventType must be 'ferie', 'permesso', or 'malattia'")

    return {
        "title": title,
        "start_date": start_date,
        "end_date": end_date,
        "event_type": event_type,
    }
