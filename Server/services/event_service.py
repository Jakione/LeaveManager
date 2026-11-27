from extensions import db
from models import Event, User
from services import request_service, settings_service
from utils.errors import ForbiddenError, NotFoundError
from utils.validators import parse_event_payload


def list_approved_events() -> list[dict]:
    approved_events = db.session.scalars(
        db.select(Event).order_by(
            Event.start_date.asc(),
            Event.start_time.asc().nulls_first(),
            Event.id.asc(),
        )
    ).all()
    return [event.to_dict() for event in approved_events]


def create_event_or_request(actor: User, data) -> tuple[dict, bool]:
    payload = parse_event_payload(data if data is not None else {})

    if actor.is_responsabile or not settings_service.is_requests_enabled():
        new_event = Event(
            title=payload["title"],
            start_date=payload["start_date"],
            end_date=payload["end_date"],
            start_time=payload["start_time"],
            end_time=payload["end_time"],
            event_type=payload["event_type"],
            user_id=actor.id,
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


def _ensure_can_mutate_event(event: Event, actor: User, action_verb: str) -> None:
    if actor.is_responsabile:
        return
    if settings_service.is_requests_enabled():
        raise ForbiddenError(
            f"Employees cannot directly {action_verb} events while the request system is enabled"
        )
    if event.user_id != actor.id:
        raise ForbiddenError(f"You can only {action_verb.split()[0]} your own events")


def update_event(event_id: int, actor: User, data) -> dict:
    event = db.session.get(Event, event_id)
    if not event:
        raise NotFoundError("Event not found")

    _ensure_can_mutate_event(event, actor, "edit or move")

    payload = parse_event_payload(
        data if data is not None else {},
        default_start_time=event.start_time,
        default_end_time=event.end_time,
    )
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
        raise NotFoundError("Event not found")

    _ensure_can_mutate_event(event, actor, "delete")

    db.session.delete(event)
    db.session.commit()
