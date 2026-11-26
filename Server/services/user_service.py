from extensions import db
from models import User, VALID_USER_ROLES
from utils.errors import NotFoundError, ValidationError


def list_users() -> list[dict]:
    all_users = db.session.scalars(db.select(User).order_by(User.id.asc())).all()
    return [user.to_dict() for user in all_users]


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
