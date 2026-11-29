from extensions import db
from models import NOTIFICATION_PREFERENCE_FIELDS, User, VALID_USER_ROLES
from utils.errors import NotFoundError, ValidationError
from utils.user_color import DEFAULT_PALETTE, HEX_COLOR_RE, get_default_color


def list_users() -> list[dict]:
    all_users = db.session.scalars(db.select(User).order_by(User.id.asc())).all()
    return [user.to_dict() for user in all_users]


def get_default_colors() -> list[str]:
    return list(DEFAULT_PALETTE)


def update_user_role(user_id: int, data) -> dict:
    if not isinstance(data, dict):
        raise ValidationError("Invalid JSON payload")

    raw_role = data.get("role")
    role = raw_role.strip().lower() if isinstance(raw_role, str) else ""
    if role not in VALID_USER_ROLES:
        raise ValidationError("role must be 'responsabile' or 'dipendente'")

    target_user = db.session.get(User, user_id)
    if not target_user:
        raise NotFoundError("User not found")

    if target_user.is_responsabile and role != "responsabile":
        responsabili_count = db.session.scalar(
            db.select(db.func.count(User.id)).where(User.role == "responsabile")
        )
        if (responsabili_count or 0) <= 1:
            raise ValidationError(
                "Cannot remove the 'responsabile' role from the last remaining responsabile"
            )

    target_user.role = role
    db.session.commit()

    return target_user.to_dict()


def update_user_color(user_id: int, data) -> dict:
    if not isinstance(data, dict):
        raise ValidationError("Invalid JSON payload")

    target_user = db.session.get(User, user_id)
    if not target_user:
        raise NotFoundError("User not found")

    raw_color = data.get("color")
    if raw_color is None or raw_color == "":
        next_color = get_default_color(target_user.id)
    elif isinstance(raw_color, str) and HEX_COLOR_RE.match(raw_color.strip()):
        next_color = raw_color.strip().lower()
    else:
        raise ValidationError("color must be a valid hex color (#RRGGBB)")

    target_user.color = next_color
    db.session.commit()

    return target_user.to_dict()


def update_notification_preferences(user: User, data) -> dict[str, bool]:
    if not isinstance(data, dict) or not data:
        raise ValidationError("Invalid JSON payload")

    unknown_keys = [
        key for key in data if key not in NOTIFICATION_PREFERENCE_FIELDS
    ]
    if unknown_keys:
        raise ValidationError(
            f"Unknown notification preference field(s): {', '.join(unknown_keys)}"
        )

    for key, value in data.items():
        if not isinstance(value, bool):
            raise ValidationError(f"{key} must be a boolean")

    for key, value in data.items():
        setattr(user, NOTIFICATION_PREFERENCE_FIELDS[key], value)

    db.session.commit()
    return user.get_notification_preferences()

