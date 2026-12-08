from extensions import db
from models import NOTIFICATION_PREFERENCE_FIELDS, User, VALID_USER_ROLES
from services.auth_service import (
    MAX_LOGIN_PASSWORD_INPUT_LENGTH,
    validate_new_password,
)
from utils.errors import NotFoundError, ValidationError
from utils.user_color import DEFAULT_PALETTE, HEX_COLOR_RE, get_default_color


def list_users() -> list[dict]:
    all_users = db.session.scalars(db.select(User).order_by(User.id.asc())).all()
    return [user.to_dict() for user in all_users]


def get_default_colors() -> list[str]:
    return list(DEFAULT_PALETTE)


def update_user_role(user_id: int, data) -> dict:
    if not isinstance(data, dict):
        raise ValidationError("Payload JSON non valido.")

    raw_role = data.get("role")
    role = raw_role.strip().lower() if isinstance(raw_role, str) else ""
    if role not in VALID_USER_ROLES:
        raise ValidationError("Il ruolo deve essere 'responsabile' oppure 'dipendente'.")

    # Acquisisce row lock in ordine deterministico (User.id ASC) con FOR UPDATE
    # per impedire deadlock e race condition sul conteggio dell'ultimo responsabile.
    if role != "responsabile":
        locked_users = db.session.scalars(
            db.select(User)
            .where(db.or_(User.role == "responsabile", User.id == user_id))
            .order_by(User.id.asc())
            .with_for_update()
            .execution_options(populate_existing=True)
        ).all()
        target_user = next((user for user in locked_users if user.id == user_id), None)
        if not target_user:
            db.session.rollback()
            raise NotFoundError("Utente non trovato.")

        if target_user.is_responsabile:
            other_responsabili = [
                user
                for user in locked_users
                if user.id != user_id and user.role == "responsabile"
            ]
            if not other_responsabili:
                db.session.rollback()
                raise ValidationError(
                    "Impossibile rimuovere il ruolo di Responsabile all'unico Responsabile rimasto."
                )
    else:
        target_user = db.session.scalar(
            db.select(User)
            .where(User.id == user_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        if not target_user:
            db.session.rollback()
            raise NotFoundError("Utente non trovato.")

    was_demoted = target_user.is_responsabile and role != "responsabile"
    target_user.role = role
    if was_demoted:
        target_user.session_version = (target_user.session_version or 1) + 1
    db.session.commit()

    return target_user.to_dict()


def update_user_color(user_id: int, data) -> dict:
    if not isinstance(data, dict):
        raise ValidationError("Payload JSON non valido.")

    target_user = db.session.get(User, user_id)
    if not target_user:
        raise NotFoundError("Utente non trovato.")

    raw_color = data.get("color")
    if raw_color is None or raw_color == "":
        next_color = get_default_color(target_user.id)
    elif isinstance(raw_color, str) and HEX_COLOR_RE.match(raw_color.strip()):
        next_color = raw_color.strip().lower()
    else:
        raise ValidationError("Il colore deve essere un valore esadecimale valido (#RRGGBB).")

    target_user.color = next_color
    db.session.commit()

    return target_user.to_dict()


def update_notification_preferences(user: User, data) -> dict[str, bool]:
    if not isinstance(data, dict) or not data:
        raise ValidationError("Payload JSON non valido.")

    unknown_keys = [
        key for key in data if key not in NOTIFICATION_PREFERENCE_FIELDS
    ]
    if unknown_keys:
        raise ValidationError(
            f"Campo/i preferenze di notifica non riconosciuto/i: {', '.join(unknown_keys)}."
        )

    for key, value in data.items():
        if not isinstance(value, bool):
            raise ValidationError(f"Il campo '{key}' deve essere un valore booleano.")

    for key, value in data.items():
        setattr(user, NOTIFICATION_PREFERENCE_FIELDS[key], value)

    db.session.commit()
    return user.get_notification_preferences()


def change_user_password(user: User, data) -> User:
    if not isinstance(data, dict):
        raise ValidationError("Payload JSON non valido.")

    current_password = (
        data.get("currentPassword")
        if isinstance(data.get("currentPassword"), str)
        else ""
    )
    new_password = (
        data.get("newPassword")
        if isinstance(data.get("newPassword"), str)
        else ""
    )

    if not current_password:
        raise ValidationError("Inserisci la password attuale.")
    if len(current_password) > MAX_LOGIN_PASSWORD_INPUT_LENGTH or not user.check_password(
        current_password
    ):
        raise ValidationError("La password attuale non è corretta.")

    validate_new_password(new_password)

    if "confirmPassword" in data and data.get("confirmPassword") is not None:
        confirm_password = (
            data.get("confirmPassword")
            if isinstance(data.get("confirmPassword"), str)
            else ""
        )
        if new_password != confirm_password:
            raise ValidationError("Le password non coincidono.")

    if user.check_password(new_password):
        raise ValidationError(
            "La nuova password deve essere diversa da quella attuale."
        )

    user.set_password(new_password)
    user.must_change_password = False
    user.session_version = (user.session_version or 1) + 1
    db.session.commit()
    return user

