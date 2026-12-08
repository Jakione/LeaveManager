from datetime import datetime, timezone
from extensions import db
from models import AppSettings, Request
from utils.errors import ConflictError, ValidationError


def get_settings_row(*, for_update: bool = False, for_share: bool = False) -> AppSettings:
    AppSettings.get_solo()
    stmt = (
        db.select(AppSettings)
        .where(AppSettings.id == 1)
        .execution_options(populate_existing=True)
    )
    if for_update:
        stmt = stmt.with_for_update()
    elif for_share:
        stmt = stmt.with_for_update(read=True)

    settings = db.session.scalar(stmt)
    if settings is None:
        settings = AppSettings.get_solo()
    return settings


def get_settings() -> dict:
    return AppSettings.get_solo().to_dict()


def is_requests_enabled(*, for_share: bool = False) -> bool:
    if for_share:
        return bool(get_settings_row(for_share=True).requests_enabled)
    return bool(AppSettings.get_solo().requests_enabled)


def ensure_requests_enabled() -> AppSettings:
    settings = get_settings_row(for_share=True)
    if not settings.requests_enabled:
        db.session.rollback()
        raise ValidationError("Il sistema di richieste è attualmente disattivato.")
    return settings


def update_settings(data) -> dict:
    if not isinstance(data, dict) or not data:
        raise ValidationError("Payload JSON non valido.")

    if "requestsEnabled" in data and not isinstance(data["requestsEnabled"], bool):
        raise ValidationError("Il campo 'requestsEnabled' deve essere un valore booleano.")

    if "autoApproveEnabled" in data and not isinstance(
        data["autoApproveEnabled"], bool
    ):
        raise ValidationError("Il campo 'autoApproveEnabled' deve essere un valore booleano.")

    if "autoApproveDays" in data:
        days = data["autoApproveDays"]
        if isinstance(days, bool) or not isinstance(days, int) or not (1 <= days <= 365):
            raise ValidationError(
                "Il numero di giorni per il silenzio assenso deve essere un intero compreso tra 1 e 365."
            )

    settings = get_settings_row(for_update=True)

    if "requestsEnabled" in data and data["requestsEnabled"] is False:
        pending_ids = db.session.scalars(
            db.select(Request.id)
            .where(Request.status == "pending")
            .order_by(Request.id.asc())
            .with_for_update()
        ).all()
        pending_count = len(pending_ids)
        if pending_count > 0:
            db.session.rollback()
            noun = "richiesta in attesa" if pending_count == 1 else "richieste in attesa"
            verb = "c'è ancora" if pending_count == 1 else "ci sono ancora"
            raise ConflictError(
                f"Impossibile disattivare il sistema di richieste: {verb} {pending_count} {noun}. "
                "Approva, rifiuta o annulla tutte le richieste in sospeso prima di disattivarlo."
            )

    if "requestsEnabled" in data:
        settings.requests_enabled = data["requestsEnabled"]

    if "autoApproveEnabled" in data:
        settings.auto_approve_enabled = data["autoApproveEnabled"]

    if "autoApproveDays" in data:
        settings.auto_approve_days = data["autoApproveDays"]

    settings.updated_at = datetime.now(timezone.utc)
    db.session.commit()

    return settings.to_dict()
