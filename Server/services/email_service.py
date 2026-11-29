from datetime import date, datetime, time
import threading
from flask import Flask, current_app, render_template
from flask_mailman import EmailMultiAlternatives
from extensions import db
from models import Event, Request, User

EVENT_TYPE_LABELS = {
    "ferie": "Ferie",
    "permesso": "Permesso",
    "malattia": "Malattia",
}

REQUEST_TYPE_LABELS = {
    "create": "nuovo inserimento",
    "update": "modifica",
    "delete": "eliminazione",
}


def _should_send_to_user(user: User | None, preference_attr: str) -> bool:
    if not current_app.config.get("MAIL_ENABLED", False):
        return False
    if user is None or not (user.email or "").strip():
        return False
    pref_value = getattr(user, preference_attr, True)
    return True if pref_value is None else bool(pref_value)


def _format_date(value: date | None) -> str:
    if value is None:
        return ""
    return value.strftime("%d/%m/%Y")


def _format_time(value: time | None) -> str | None:
    if value is None:
        return None
    return value.strftime("%H:%M")


def _event_type_label(raw_type: str | None) -> str:
    normalized = (raw_type or "ferie").strip().lower()
    return EVENT_TYPE_LABELS.get(normalized, normalized.capitalize())


def _request_type_label(raw_type: str | None) -> str | None:
    if not raw_type:
        return None
    normalized = raw_type.strip().lower()
    return REQUEST_TYPE_LABELS.get(normalized)


def _get_frontend_urls() -> tuple[str | None, str | None]:
    base_url = (current_app.config.get("FRONTEND_URL") or "").strip().rstrip("/")
    if not base_url:
        return None, None
    return base_url, base_url


def _build_item_context(item: Request | Event) -> dict:
    app_url, settings_url = _get_frontend_urls()
    return {
        "event_title": item.title,
        "event_type": _event_type_label(item.event_type),
        "start_date": _format_date(item.start_date),
        "end_date": _format_date(item.end_date),
        "start_time": _format_time(item.start_time),
        "end_time": _format_time(item.end_time),
        "request_type_label": _request_type_label(getattr(item, "request_type", None)),
        "app_url": app_url,
        "settings_url": settings_url,
    }


def _format_plain_details(ctx: dict) -> str:
    lines = [
        f"- Titolo: {ctx['event_title']}",
        f"- Tipologia: {ctx['event_type']}",
        f"- Data inizio: {ctx['start_date']}",
        f"- Data fine: {ctx['end_date']}",
    ]
    if ctx.get("start_time") and ctx.get("end_time"):
        lines.append(f"- Orario: {ctx['start_time']} - {ctx['end_time']}")
    return "\n".join(lines)


def _plain_footer(settings_url: str | None) -> str:
    if settings_url:
        return (
            "\n--\nQuesta è una notifica automatica inviata da LeaveManager.\n"
            f"Puoi modificare o disattivare le notifiche dalle Impostazioni: {settings_url}"
        )
    return (
        "\n--\nQuesta è una notifica automatica inviata da LeaveManager.\n"
        "Puoi modificare o disattivare le notifiche dalle Impostazioni del tuo account."
    )


def _send_in_thread(app: Flask, msg: EmailMultiAlternatives) -> None:
    with app.app_context():
        try:
            msg.send()
        except Exception:
            app.logger.exception(
                "Errore durante l'invio dell'email '%s' a %s",
                msg.subject,
                msg.to,
            )


def _dispatch_async_email(
    *,
    subject: str,
    recipient: str,
    text_body: str,
    template_name: str,
    context: dict,
) -> bool:
    try:
        html_body = render_template(template_name, **context)
        msg = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=current_app.config.get("MAIL_DEFAULT_SENDER"),
            to=[recipient.strip()],
        )
        msg.attach_alternative(html_body, "text/html")

        app = current_app._get_current_object()  # type: ignore[attr-defined]
        thread = threading.Thread(
            target=_send_in_thread,
            args=(app, msg),
            daemon=True,
        )
        thread.start()
        return True
    except Exception:
        current_app.logger.exception(
            "Errore nella preparazione dell'email '%s' per %s",
            subject,
            recipient,
        )
        return False


def send_request_created_email(
    manager: User | None,
    req: Request,
    *,
    requester_name: str | None = None,
) -> bool:
    if not _should_send_to_user(manager, "notify_request_created"):
        return False

    author_name = requester_name or (req.user.name if req.user else "Un dipendente")
    ctx = {
        **_build_item_context(req),
        "recipient_name": manager.name,
        "requester_name": author_name,
    }
    req_label = f" di {ctx['request_type_label']}" if ctx["request_type_label"] else ""
    text_body = (
        f"Ciao {manager.name},\n\n"
        f"{author_name} ha inviato una nuova richiesta{req_label} su LeaveManager.\n\n"
        f"{_format_plain_details(ctx)}\n"
        + (f"\nGestisci la richiesta su: {ctx['app_url']}\n" if ctx["app_url"] else "")
        + _plain_footer(ctx["settings_url"])
    )

    return _dispatch_async_email(
        subject=f"[LeaveManager] Nuova richiesta da {author_name}: {req.title}",
        recipient=manager.email,
        text_body=text_body,
        template_name="emails/request_created.html",
        context=ctx,
    )


def notify_responsabili_request_created(
    req: Request,
    *,
    actor: User | None = None,
) -> int:
    if not current_app.config.get("MAIL_ENABLED", False):
        return 0

    requester_name = (
        actor.name
        if actor is not None
        else (req.user.name if req.user else "Un dipendente")
    )
    stmt = db.select(User).where(
        User.role == "responsabile",
        User.notify_request_created.is_(True),
    )
    managers = db.session.scalars(stmt).all()

    sent_count = 0
    for manager in managers:
        if send_request_created_email(manager, req, requester_name=requester_name):
            sent_count += 1
    return sent_count


def send_request_approved_email(
    user: User | None,
    item: Request | Event,
    *,
    reviewer_name: str | None = None,
) -> bool:
    if not _should_send_to_user(user, "notify_request_approved"):
        return False

    resolved_reviewer = reviewer_name or (
        item.reviewed_by.name
        if isinstance(item, Request) and item.reviewed_by
        else None
    )
    ctx = {
        **_build_item_context(item),
        "user_name": user.name,
        "reviewer_name": resolved_reviewer,
    }
    req_label = f" di {ctx['request_type_label']}" if ctx["request_type_label"] else ""
    by_clause = f" da {resolved_reviewer}" if resolved_reviewer else ""
    text_body = (
        f"Ciao {user.name},\n\n"
        f"La tua richiesta{req_label} è stata approvata{by_clause}.\n\n"
        f"{_format_plain_details(ctx)}\n"
        + (
            f"\nConsulta il calendario su: {ctx['app_url']}\n"
            if ctx["app_url"]
            else ""
        )
        + _plain_footer(ctx["settings_url"])
    )

    return _dispatch_async_email(
        subject=f"[LeaveManager] Richiesta approvata: {item.title}",
        recipient=user.email,
        text_body=text_body,
        template_name="emails/request_approved.html",
        context=ctx,
    )


def send_request_rejected_email(
    user: User | None,
    req: Request,
    *,
    reviewer_name: str | None = None,
) -> bool:
    if not _should_send_to_user(user, "notify_request_rejected"):
        return False

    resolved_reviewer = reviewer_name or (
        req.reviewed_by.name if req.reviewed_by else None
    )
    ctx = {
        **_build_item_context(req),
        "user_name": user.name,
        "reviewer_name": resolved_reviewer,
    }
    req_label = f" di {ctx['request_type_label']}" if ctx["request_type_label"] else ""
    by_clause = f" da {resolved_reviewer}" if resolved_reviewer else ""
    text_body = (
        f"Ciao {user.name},\n\n"
        f"La tua richiesta{req_label} è stata rifiutata{by_clause}.\n\n"
        f"{_format_plain_details(ctx)}\n"
        + (f"\nAccedi a LeaveManager: {ctx['app_url']}\n" if ctx["app_url"] else "")
        + _plain_footer(ctx["settings_url"])
    )

    return _dispatch_async_email(
        subject=f"[LeaveManager] Richiesta rifiutata: {req.title}",
        recipient=user.email,
        text_body=text_body,
        template_name="emails/request_rejected.html",
        context=ctx,
    )


def send_auto_approved_email(
    user: User | None,
    item: Request | Event,
    *,
    auto_approve_days: int | None = None,
) -> bool:
    if not _should_send_to_user(user, "notify_auto_approved"):
        return False

    ctx = {
        **_build_item_context(item),
        "user_name": user.name,
        "auto_approve_days": auto_approve_days,
    }
    req_label = f" di {ctx['request_type_label']}" if ctx["request_type_label"] else ""
    days_clause = (
        f" (dopo {auto_approve_days} giorni senza revisione)"
        if auto_approve_days
        else ""
    )
    text_body = (
        f"Ciao {user.name},\n\n"
        f"La tua richiesta{req_label} è stata approvata automaticamente per silenzio-assenso{days_clause}.\n\n"
        f"{_format_plain_details(ctx)}\n"
        + (
            f"\nConsulta il calendario su: {ctx['app_url']}\n"
            if ctx["app_url"]
            else ""
        )
        + _plain_footer(ctx["settings_url"])
    )

    return _dispatch_async_email(
        subject=f"[LeaveManager] Richiesta approvata per silenzio-assenso: {item.title}",
        recipient=user.email,
        text_body=text_body,
        template_name="emails/auto_approved.html",
        context=ctx,
    )


def send_upcoming_reminder_email(
    user: User | None,
    event: Event,
    *,
    days_remaining: int | None = None,
) -> bool:
    if not _should_send_to_user(user, "notify_upcoming_event"):
        return False

    computed_days = (
        days_remaining
        if days_remaining is not None
        else (event.start_date - datetime.now().date()).days
    )
    ctx = {
        **_build_item_context(event),
        "user_name": user.name,
        "days_remaining": computed_days,
    }
    when_clause = (
        f"tra {computed_days} giorni" if computed_days is not None else "a breve"
    )
    text_body = (
        f"Ciao {user.name},\n\n"
        f"Ti ricordiamo che il tuo evento inizierà {when_clause}.\n\n"
        f"{_format_plain_details(ctx)}\n"
        + (f"\nVisualizza i tuoi eventi su: {ctx['app_url']}\n" if ctx["app_url"] else "")
        + _plain_footer(ctx["settings_url"])
    )

    return _dispatch_async_email(
        subject=f"[LeaveManager] Promemoria evento tra {computed_days} giorni: {event.title}",
        recipient=user.email,
        text_body=text_body,
        template_name="emails/upcoming_reminder.html",
        context=ctx,
    )
