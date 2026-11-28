from sqlalchemy.exc import IntegrityError
from extensions import db
from models import User, VALID_USER_ROLES
from utils.errors import (
    ConflictError,
    ForbiddenError,
    UnauthorizedError,
    ValidationError,
)
from utils.user_color import FALLBACK_COLOR, HEX_COLOR_RE, get_default_color


def serialize_authenticated_user(user: User) -> dict:
    return {
        **user.to_dict(),
        "email": user.email,
    }


def register_user(data, *, actor=None) -> dict:
    users_count = db.session.scalar(db.select(db.func.count(User.id))) or 0
    is_first_user = users_count == 0

    if not is_first_user:
        if actor is None or not getattr(actor, "is_authenticated", False):
            raise UnauthorizedError("Unauthorized")
        if not getattr(actor, "is_responsabile", False):
            raise ForbiddenError(
                "Forbidden: only users with role 'responsabile' can perform this action"
            )

    payload = data if isinstance(data, dict) else {}
    name = (payload.get("name") or "").strip() if isinstance(payload.get("name"), str) else ""
    email = (
        (payload.get("email") or "").strip().lower()
        if isinstance(payload.get("email"), str)
        else ""
    )
    password = payload.get("password") if isinstance(payload.get("password"), str) else ""
    raw_role = payload.get("role")
    raw_color = (
        (payload.get("color") or "").strip()
        if isinstance(payload.get("color"), str)
        else ""
    )

    if not name or not email or not password:
        raise ValidationError("Name, email and password are required")

    if len(name) > 100:
        raise ValidationError("Name must be 100 characters or fewer")

    if len(email) > 120 or "@" not in email:
        raise ValidationError("Please provide a valid email address")

    if is_first_user:
        role = "responsabile"
    elif raw_role is None or raw_role == "":
        role = "dipendente"
    elif isinstance(raw_role, str) and raw_role.strip().lower() in VALID_USER_ROLES:
        role = raw_role.strip().lower()
    else:
        raise ValidationError("role must be 'responsabile' or 'dipendente'")

    has_custom_color = bool(HEX_COLOR_RE.match(raw_color))
    if raw_color and not has_custom_color:
        raise ValidationError("color must be a valid hex color (#RRGGBB)")

    existing_user = db.session.scalar(db.select(User).where(User.email == email))
    if existing_user:
        raise ConflictError("Email already registered")

    new_user = User(
        name=name,
        email=email,
        color=raw_color if has_custom_color else FALLBACK_COLOR,
        role=role,
    )
    new_user.set_password(password)

    try:
        db.session.add(new_user)
        db.session.flush()
        if not has_custom_color:
            new_user.color = get_default_color(new_user.id)
        db.session.commit()
    except IntegrityError as exc:
        db.session.rollback()
        raise ConflictError("Email already registered") from exc

    return serialize_authenticated_user(new_user)


def authenticate_user(data) -> tuple[User, bool]:
    payload = data if isinstance(data, dict) else {}
    email = (
        (payload.get("email") or "").strip().lower()
        if isinstance(payload.get("email"), str)
        else ""
    )
    password = payload.get("password") if isinstance(payload.get("password"), str) else ""
    remember = bool(payload.get("remember", False))

    if not email or not password:
        raise ValidationError("Email and password are required")

    user = db.session.scalar(db.select(User).where(User.email == email))
    if not user or not user.check_password(password):
        raise UnauthorizedError("Invalid email or password")

    return user, remember
