from datetime import datetime, timedelta, timezone
from extensions import db
from models import (
    AppSettings,
    Event,
    Request,
    User,
    VALID_REQUEST_STATUSES,
    VALID_REQUEST_TYPES,
)
from services import email_service, settings_service
from utils.errors import ConflictError, ForbiddenError, NotFoundError, ValidationError
from utils.validators import parse_event_payload


def _apply_request_approval(req: Request, reviewer_id: int | None = None) -> Event | None:
    req_type = req.request_type or "create"
    resulting_event = None

    if req_type == "create":
        resulting_event = Event(
            title=req.title,
            start_date=req.start_date,
            end_date=req.end_date,
            start_time=req.start_time,
            end_time=req.end_time,
            event_type=req.event_type or "ferie",
            user_id=req.user_id,
        )
        db.session.add(resulting_event)
        db.session.flush()
        req.event_id = resulting_event.id
    elif req_type == "update":
        if not req.event:
            raise ConflictError("Cannot approve update: original event no longer exists")
        if req.event.start_date != req.start_date:
            req.event.last_reminder_sent_at = None
        req.event.title = req.title
        req.event.start_date = req.start_date
        req.event.end_date = req.end_date
        req.event.start_time = req.start_time
        req.event.end_time = req.end_time
        req.event.event_type = req.event_type or "ferie"
        resulting_event = req.event
    elif req_type == "delete":
        if not req.event:
            raise ConflictError("Cannot approve delete: original event no longer exists")
        db.session.delete(req.event)
        req.event_id = None

    req.status = "approved"
    req.reviewed_by_id = reviewer_id
    req.reviewed_at = datetime.now(timezone.utc)
    return resulting_event


def _resolve_request_owner_id(actor: User, data: dict, target_event: Event | None) -> int:
    raw_user_id = data.get("userId")

    if target_event is not None:
        if raw_user_id is not None:
            if isinstance(raw_user_id, bool) or not isinstance(raw_user_id, int) or raw_user_id <= 0:
                raise ValidationError("userId must be a positive integer")
            if raw_user_id != target_event.user_id:
                raise ValidationError(
                    "userId does not match the owner of the target event"
                )
        return target_event.user_id

    if raw_user_id is None:
        return actor.id

    if isinstance(raw_user_id, bool) or not isinstance(raw_user_id, int) or raw_user_id <= 0:
        raise ValidationError("userId must be a positive integer")

    if raw_user_id == actor.id:
        return actor.id

    if not actor.is_responsabile:
        raise ForbiddenError(
            "Forbidden: only users with role 'responsabile' can create requests for other users"
        )

    target_user = db.session.get(User, raw_user_id)
    if not target_user:
        raise NotFoundError("Selected user not found")

    return target_user.id


def auto_approve_expired_requests() -> int:
    settings = AppSettings.get_solo()
    if not settings.requests_enabled or not settings.auto_approve_enabled:
        return 0

    settings = settings_service.get_settings_row(for_share=True)
    if not settings.requests_enabled or not settings.auto_approve_enabled:
        db.session.rollback()
        return 0

    cutoff = datetime.now(timezone.utc) - timedelta(days=settings.auto_approve_days)
    expired = db.session.scalars(
        db.select(Request)
        .where(Request.status == "pending", Request.created_at <= cutoff)
        .order_by(Request.created_at.asc(), Request.id.asc())
        .with_for_update(skip_locked=True)
    ).all()
    if not expired:
        db.session.rollback()
        return 0

    approved_requests: list[Request] = []
    for req in expired:
        if (req.request_type or "create") in ("update", "delete") and not req.event:
            req.status = "rejected"
            req.reviewed_at = datetime.now(timezone.utc)
            continue
        _apply_request_approval(req, reviewer_id=None)
        approved_requests.append(req)

    db.session.commit()
    for req in approved_requests:
        email_service.send_auto_approved_email(
            req.user,
            req,
            auto_approve_days=settings.auto_approve_days,
        )
    return len(expired)


def list_requests(actor: User, raw_status: str | None = None) -> list[dict]:
    if not settings_service.is_requests_enabled():
        return []

    auto_approve_expired_requests()

    stmt = db.select(Request)

    if raw_status is not None and raw_status.strip() != "":
        status_filter = raw_status.strip().lower()
        if status_filter not in VALID_REQUEST_STATUSES:
            raise ValidationError(
                "status filter must be 'pending', 'approved', or 'rejected'"
            )
        stmt = stmt.where(Request.status == status_filter)

    stmt = stmt.order_by(Request.created_at.desc(), Request.id.desc())
    rows = db.session.scalars(stmt).all()
    return [req.to_dict() for req in rows]


def create_from_event_payload(actor: User, payload: dict) -> dict:
    new_request = Request(
        user_id=actor.id,
        event_id=None,
        request_type="create",
        title=payload["title"],
        start_date=payload["start_date"],
        end_date=payload["end_date"],
        start_time=payload["start_time"],
        end_time=payload["end_time"],
        event_type=payload["event_type"],
        status="pending",
    )
    db.session.add(new_request)
    db.session.commit()
    email_service.notify_responsabili_request_created(new_request, actor=actor)
    return new_request.to_dict()


def create_request(actor: User, data) -> dict:
    settings_service.ensure_requests_enabled()

    if not isinstance(data, dict):
        raise ValidationError("Invalid JSON payload")

    raw_type = data.get("requestType")
    request_type = (
        raw_type.strip().lower()
        if isinstance(raw_type, str) and raw_type.strip()
        else "create"
    )
    if request_type not in VALID_REQUEST_TYPES:
        raise ValidationError("requestType must be 'create', 'update', or 'delete'")

    target_event = None
    if request_type in ("update", "delete"):
        raw_event_id = data.get("eventId")
        if not isinstance(raw_event_id, int) or isinstance(raw_event_id, bool):
            raise ValidationError("eventId is required for update and delete requests")

        target_event = db.session.get(Event, raw_event_id)
        if not target_event:
            raise NotFoundError("Target event not found")

        if not actor.is_responsabile and target_event.user_id != actor.id:
            raise ForbiddenError("You can only submit requests for your own events")

        existing_pending = db.session.scalar(
            db.select(Request).where(
                Request.event_id == target_event.id,
                Request.status == "pending",
            )
        )
        if existing_pending:
            raise ConflictError("There is already a pending request for this event")

    if request_type == "delete":
        payload = {
            "title": target_event.title,
            "start_date": target_event.start_date,
            "end_date": target_event.end_date,
            "start_time": target_event.start_time,
            "end_time": target_event.end_time,
            "event_type": target_event.event_type or "ferie",
        }
    elif request_type == "update":
        payload = parse_event_payload(
            data,
            default_start_time=target_event.start_time,
            default_end_time=target_event.end_time,
        )
    else:
        payload = parse_event_payload(data)

    owner_user_id = _resolve_request_owner_id(actor, data, target_event)

    new_request = Request(
        user_id=owner_user_id,
        event_id=target_event.id if target_event else None,
        request_type=request_type,
        title=payload["title"],
        start_date=payload["start_date"],
        end_date=payload["end_date"],
        start_time=payload["start_time"],
        end_time=payload["end_time"],
        event_type=payload["event_type"],
        status="pending",
    )
    db.session.add(new_request)
    db.session.commit()
    email_service.notify_responsabili_request_created(new_request, actor=actor)

    return new_request.to_dict()


def _get_request_for_update(request_id: int) -> Request | None:
    return db.session.scalar(
        db.select(Request).where(Request.id == request_id).with_for_update()
    )


def approve_request(request_id: int, reviewer: User) -> dict:
    settings_service.ensure_requests_enabled()

    req = _get_request_for_update(request_id)
    if not req:
        db.session.rollback()
        raise NotFoundError("Request not found")

    if req.status != "pending":
        db.session.rollback()
        raise ConflictError(f"Request has already been {req.status}")

    resulting_event = _apply_request_approval(req, reviewer_id=reviewer.id)
    db.session.commit()
    email_service.send_request_approved_email(
        req.user,
        req,
        reviewer_name=reviewer.name,
    )

    return {
        "request": req.to_dict(),
        "event": resulting_event.to_dict() if resulting_event else None,
    }


def reject_request(request_id: int, reviewer: User) -> dict:
    settings_service.ensure_requests_enabled()

    req = _get_request_for_update(request_id)
    if not req:
        db.session.rollback()
        raise NotFoundError("Request not found")

    if req.status != "pending":
        db.session.rollback()
        raise ConflictError(f"Request has already been {req.status}")

    req.status = "rejected"
    req.reviewed_by_id = reviewer.id
    req.reviewed_at = datetime.now(timezone.utc)
    db.session.commit()
    email_service.send_request_rejected_email(
        req.user,
        req,
        reviewer_name=reviewer.name,
    )

    return {"request": req.to_dict()}


def update_request(request_id: int, actor: User, data) -> dict:
    settings_service.ensure_requests_enabled()

    req = _get_request_for_update(request_id)
    if not req:
        db.session.rollback()
        raise NotFoundError("Request not found")

    if req.user_id != actor.id:
        db.session.rollback()
        raise ForbiddenError("You can only edit your own requests")

    if req.status != "pending":
        db.session.rollback()
        raise ConflictError("Only pending requests can be edited")

    req_type = req.request_type or "create"
    if req_type == "delete":
        db.session.rollback()
        raise ValidationError(
            "Delete requests cannot be edited; cancel it if no longer needed"
        )

    if req_type == "update" and not req.event:
        db.session.rollback()
        raise ConflictError("Cannot edit update request: original event no longer exists")

    payload = parse_event_payload(
        data if data is not None else {},
        default_start_time=req.start_time,
        default_end_time=req.end_time,
    )

    has_changes = (
        req.title != payload["title"]
        or req.start_date != payload["start_date"]
        or req.end_date != payload["end_date"]
        or req.start_time != payload["start_time"]
        or req.end_time != payload["end_time"]
        or (req.event_type or "ferie") != payload["event_type"]
    )
    if not has_changes:
        result = req.to_dict()
        db.session.rollback()
        return result

    # Tratta la richiesta modificata come una nuova richiesta:
    # sostituisce il record pending precedente (nuovo ID -> elimina race condition TOCTOU
    # se un Responsabile stava approvando la versione vecchia), azzera il timer del
    # silenzio-assenso (created_at = now) e invia una nuova notifica email ai Responsabili.
    replacement_request = Request(
        user_id=req.user_id,
        event_id=req.event_id,
        request_type=req_type,
        title=payload["title"],
        start_date=payload["start_date"],
        end_date=payload["end_date"],
        start_time=payload["start_time"],
        end_time=payload["end_time"],
        event_type=payload["event_type"],
        status="pending",
        created_at=datetime.now(timezone.utc),
    )
    db.session.add(replacement_request)
    db.session.flush()
    db.session.delete(req)
    db.session.commit()
    email_service.notify_responsabili_request_created(replacement_request, actor=actor)

    return replacement_request.to_dict()


def cancel_request(request_id: int, actor: User) -> None:
    settings_service.ensure_requests_enabled()

    req = _get_request_for_update(request_id)
    if not req:
        db.session.rollback()
        raise NotFoundError("Request not found")

    if not actor.is_responsabile and req.user_id != actor.id:
        db.session.rollback()
        raise ForbiddenError("You can only cancel your own requests")

    if req.status != "pending":
        db.session.rollback()
        raise ConflictError("Only pending requests can be cancelled")

    db.session.delete(req)
    db.session.commit()
