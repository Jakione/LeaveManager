from datetime import date, time
import re
from models import VALID_EVENT_TYPES
from utils.errors import ValidationError

CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]+")


def parse_optional_time(raw_value, field_name: str) -> time | None:
    if raw_value is None:
        return None
    if not isinstance(raw_value, str):
        raise ValidationError(f"{field_name} must be a time string (HH:MM) or null")

    cleaned = raw_value.strip()
    if cleaned == "":
        return None

    try:
        parsed = time.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValidationError(
            f"{field_name} must be a valid time in HH:MM format"
        ) from exc

    if parsed.tzinfo is not None:
        raise ValidationError(f"{field_name} must not include a timezone offset")

    return parsed


def parse_event_payload(
    data,
    *,
    default_start_time: time | None = None,
    default_end_time: time | None = None,
) -> dict:
    if not isinstance(data, dict):
        raise ValidationError("Invalid JSON payload")

    raw_title = data.get("title")
    title = (
        CONTROL_CHARS_RE.sub(" ", raw_title).strip()
        if isinstance(raw_title, str)
        else ""
    )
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

    has_time_fields = "startTime" in data or "endTime" in data
    if has_time_fields:
        start_time = parse_optional_time(data.get("startTime"), "startTime")
        end_time = parse_optional_time(data.get("endTime"), "endTime")
    else:
        start_time = default_start_time
        end_time = default_end_time

    if (start_time is None) != (end_time is None):
        raise ValidationError(
            "Both startTime and endTime must be provided together, or both omitted for all-day events"
        )

    if start_date == end_date and start_time is not None and end_time <= start_time:
        raise ValidationError(
            "endTime must be later than startTime when startDate and endDate are the same day"
        )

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
        "start_time": start_time,
        "end_time": end_time,
        "event_type": event_type,
    }
