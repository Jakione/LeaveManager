from datetime import datetime, timedelta
import os
import sys
from zoneinfo import ZoneInfo
from flask import Flask
from sqlalchemy.orm import joinedload
from extensions import db, scheduler
from models import Event
from services import email_service, request_service

REMINDER_DAYS_AHEAD = (7, 3)


def _current_scheduler_date():
    tz_name = (
        scheduler.app.config.get("SCHEDULER_TIMEZONE", "Europe/Rome")
        if scheduler.app
        else "Europe/Rome"
    )
    return datetime.now(ZoneInfo(tz_name)).date()


def send_upcoming_event_reminders_job() -> int:
    if scheduler.app is None:
        return 0

    with scheduler.app.app_context():
        if not scheduler.app.config.get("MAIL_ENABLED", False):
            return 0

        try:
            today = _current_scheduler_date()
            target_dates = [
                today + timedelta(days=days) for days in REMINDER_DAYS_AHEAD
            ]

            events = db.session.scalars(
                db.select(Event)
                .options(joinedload(Event.user))
                .where(
                    Event.start_date.in_(target_dates),
                    db.or_(
                        Event.last_reminder_sent_at.is_(None),
                        Event.last_reminder_sent_at != today,
                    ),
                )
                .order_by(Event.start_date.asc(), Event.id.asc())
            ).all()

            if not events:
                return 0

            sent_count = 0
            for event in events:
                days_remaining = (event.start_date - today).days
                if email_service.send_upcoming_reminder_email(
                    event.user,
                    event,
                    days_remaining=days_remaining,
                ):
                    sent_count += 1
                event.last_reminder_sent_at = today

            db.session.commit()
            return sent_count
        except Exception:
            db.session.rollback()
            scheduler.app.logger.exception(
                "Errore durante l'esecuzione del job upcoming_event_reminders"
            )
            return 0


def auto_approve_requests_job() -> int:
    if scheduler.app is None:
        return 0

    with scheduler.app.app_context():
        try:
            return request_service.auto_approve_expired_requests()
        except Exception:
            db.session.rollback()
            scheduler.app.logger.exception(
                "Errore durante l'esecuzione del job auto_approve_expired_requests"
            )
            return 0


def register_scheduler_jobs() -> None:
    scheduler.add_job(
        id="upcoming_event_reminders",
        func=send_upcoming_event_reminders_job,
        trigger="cron",
        hour=8,
        minute=0,
        misfire_grace_time=3600,
        coalesce=True,
        max_instances=1,
        replace_existing=True,
    )
    scheduler.add_job(
        id="auto_approve_expired_requests",
        func=auto_approve_requests_job,
        trigger="interval",
        hours=1,
        misfire_grace_time=600,
        coalesce=True,
        max_instances=1,
        replace_existing=True,
    )


def _should_start_scheduler(app: Flask) -> bool:
    if app.config.get("TESTING") or not app.config.get("SCHEDULER_ENABLED", True):
        return False

    caller = os.path.basename(sys.argv[0] or "")
    if caller in {"-c", "pytest", "py.test"} or "unittest" in sys.argv:
        return False

    if os.environ.get("FLASK_RUN_FROM_CLI") == "true" and "run" not in sys.argv[1:]:
        return False

    is_debug_mode = (
        app.debug
        or "--debug" in sys.argv[1:]
        or os.environ.get("FLASK_DEBUG", "").strip().lower() in {"1", "true"}
    )
    return not is_debug_mode or os.environ.get("WERKZEUG_RUN_MAIN") == "true"


def init_scheduler(app: Flask) -> None:
    if not scheduler.running:
        scheduler.init_app(app)
        register_scheduler_jobs()
        if _should_start_scheduler(app):
            scheduler.start()
    else:
        scheduler.app = app

