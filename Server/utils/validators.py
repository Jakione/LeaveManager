from datetime import date, time
import re
from models import VALID_EVENT_TYPES
from utils.errors import ValidationError

CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]+")


def parse_optional_time(raw_value, field_name: str) -> time | None:
    if raw_value is None:
        return None
    if not isinstance(raw_value, str):
        raise ValidationError(
            f"Il campo '{field_name}' deve essere un orario nel formato HH:MM oppure nullo."
        )

    cleaned = raw_value.strip()
    if cleaned == "":
        return None

    try:
        parsed = time.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValidationError(
            f"Il campo '{field_name}' deve essere un orario valido nel formato HH:MM."
        ) from exc

    if parsed.tzinfo is not None:
        raise ValidationError(
            f"Il campo '{field_name}' non deve includere un fuso orario."
        )

    return parsed


def parse_event_payload(
    data,
    *,
    default_start_time: time | None = None,
    default_end_time: time | None = None,
) -> dict:
    if not isinstance(data, dict):
        raise ValidationError("Payload JSON non valido.")

    raw_title = data.get("title")
    title = (
        CONTROL_CHARS_RE.sub(" ", raw_title).strip()
        if isinstance(raw_title, str)
        else ""
    )
    if not title:
        raise ValidationError("Il titolo è obbligatorio.")
    if len(title) > 200:
        raise ValidationError("Il titolo non può superare i 200 caratteri.")

    raw_start = data.get("startDate")
    raw_end = data.get("endDate")
    if not isinstance(raw_start, str) or not isinstance(raw_end, str):
        raise ValidationError(
            "Data di inizio e data di fine devono essere stringhe nel formato ISO (YYYY-MM-DD)."
        )

    try:
        start_date = date.fromisoformat(raw_start.strip())
        end_date = date.fromisoformat(raw_end.strip())
    except ValueError as exc:
        raise ValidationError(
            "Data di inizio e data di fine devono essere date valide nel formato ISO (YYYY-MM-DD)."
        ) from exc

    if end_date < start_date:
        raise ValidationError(
            "La data di fine non può essere precedente alla data di inizio."
        )

    has_time_fields = "startTime" in data or "endTime" in data
    if has_time_fields:
        start_time = parse_optional_time(data.get("startTime"), "startTime")
        end_time = parse_optional_time(data.get("endTime"), "endTime")
    else:
        start_time = default_start_time
        end_time = default_end_time

    if (start_time is None) != (end_time is None):
        raise ValidationError(
            "Ora di inizio e ora di fine devono essere specificate entrambe, oppure entrambe omesse per gli eventi di tutto il giorno."
        )

    if start_date == end_date and start_time is not None and end_time <= start_time:
        raise ValidationError(
            "Nello stesso giorno l'ora di fine deve essere successiva all'ora di inizio."
        )

    raw_event_type = data.get("eventType")
    if raw_event_type is None or raw_event_type == "":
        event_type = "ferie"
    elif isinstance(raw_event_type, str):
        event_type = raw_event_type.strip().lower()
    else:
        raise ValidationError(
            "La tipologia evento deve essere 'ferie', 'permesso' oppure 'malattia'."
        )

    if event_type not in VALID_EVENT_TYPES:
        raise ValidationError(
            "La tipologia evento deve essere 'ferie', 'permesso' oppure 'malattia'."
        )

    return {
        "title": title,
        "start_date": start_date,
        "end_date": end_date,
        "start_time": start_time,
        "end_time": end_time,
        "event_type": event_type,
    }
