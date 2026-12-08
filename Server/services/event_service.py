from extensions import db
from models import Event, User
from services import request_service, settings_service
from utils.errors import ForbiddenError, NotFoundError, ValidationError
from utils.validators import parse_event_payload


def list_approved_events() -> list[dict]:
    request_service.auto_approve_expired_requests()
    approved_events = db.session.scalars(
        db.select(Event).order_by(
            Event.start_date.asc(),
            Event.start_time.asc().nulls_first(),
            Event.id.asc(),
        )
    ).all()
    return [event.to_dict() for event in approved_events]


def _resolve_target_user(actor: User, data: dict) -> User:
    raw_user_id = data.get("userId")
    if raw_user_id is None:
        return actor

    if isinstance(raw_user_id, bool) or not isinstance(raw_user_id, int) or raw_user_id <= 0:
        raise ValidationError("L'identificativo utente deve essere un intero positivo.")

    if raw_user_id == actor.id:
        return actor

    if not actor.is_responsabile:
        raise ForbiddenError(
            "Accesso negato: solo i Responsabili possono creare eventi per altri utenti."
        )

    target_user = db.session.get(User, raw_user_id)
    if not target_user:
        raise NotFoundError("Utente selezionato non trovato.")

    return target_user


def create_event_or_request(actor: User, data) -> tuple[dict, bool]:
    normalized_data = data if data is not None else {}
    payload = parse_event_payload(normalized_data)
    target_user = _resolve_target_user(actor, normalized_data)

    if actor.is_responsabile or not settings_service.is_requests_enabled(for_share=True):
        new_event = Event(
            title=payload["title"],
            start_date=payload["start_date"],
            end_date=payload["end_date"],
            start_time=payload["start_time"],
            end_time=payload["end_time"],
            event_type=payload["event_type"],
            user_id=target_user.id,
        )
        db.session.add(new_event)
        db.session.commit()
        return (
            {
                **new_event.to_dict(),
                "status": "approved",
                "isRequest": False,
            },
            False,
        )

    created_request = request_service.create_from_event_payload(actor, payload)
    return {**created_request, "isRequest": True}, True


def _ensure_can_mutate_event(event: Event, actor: User, action_label: str) -> None:
    if actor.is_responsabile:
        return
    if settings_service.is_requests_enabled(for_share=True):
        db.session.rollback()
        raise ForbiddenError(
            f"I dipendenti non possono {action_label} direttamente gli eventi mentre il sistema di richieste è attivo."
        )
    if event.user_id != actor.id:
        db.session.rollback()
        raise ForbiddenError(f"Puoi {action_label} solo i tuoi eventi.")


def update_event(event_id: int, actor: User, data) -> dict:
    event = db.session.get(Event, event_id)
    if not event:
        raise NotFoundError("Evento non trovato.")

    _ensure_can_mutate_event(event, actor, "modificare o spostare")

    payload = parse_event_payload(
        data if data is not None else {},
        default_start_time=event.start_time,
        default_end_time=event.end_time,
    )
    if event.start_date != payload["start_date"]:
        event.last_reminder_sent_at = None
    event.title = payload["title"]
    event.start_date = payload["start_date"]
    event.end_date = payload["end_date"]
    event.start_time = payload["start_time"]
    event.end_time = payload["end_time"]
    event.event_type = payload["event_type"]
    db.session.commit()

    return event.to_dict()


def delete_event(event_id: int, actor: User) -> None:
    event = db.session.get(Event, event_id)
    if not event:
        raise NotFoundError("Evento non trovato.")

    _ensure_can_mutate_event(event, actor, "eliminare")

    db.session.delete(event)
    db.session.commit()
