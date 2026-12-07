import re
from sqlalchemy.exc import IntegrityError
from werkzeug.security import check_password_hash, generate_password_hash
from extensions import db
from models import User, VALID_USER_ROLES
from utils.errors import (
    ConflictError,
    ForbiddenError,
    UnauthorizedError,
    ValidationError,
)
from utils.user_color import FALLBACK_COLOR, HEX_COLOR_RE, get_default_color

MIN_PASSWORD_LENGTH = 8
MAX_PASSWORD_LENGTH = 128
MAX_LOGIN_PASSWORD_INPUT_LENGTH = 1024
EMAIL_RE = re.compile(r"^[^@\s\r\n]+@[^@\s\r\n]+\.[^@\s\r\n]+$")
CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]+")
_DUMMY_PASSWORD_HASH = generate_password_hash("LeaveManager-dummy-timing-guard-2026")


def validate_new_password(password: str) -> None:
    if not isinstance(password, str) or not password.strip():
        raise ValidationError("La password è obbligatoria.")
    if len(password) < MIN_PASSWORD_LENGTH:
        raise ValidationError(
            f"La password deve contenere almeno {MIN_PASSWORD_LENGTH} caratteri."
        )
    if len(password) > MAX_PASSWORD_LENGTH:
        raise ValidationError(
            f"La password non può superare i {MAX_PASSWORD_LENGTH} caratteri."
        )


def serialize_authenticated_user(user: User) -> dict:
    return user.to_dict(include_private=True)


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
    raw_name = payload.get("name") if isinstance(payload.get("name"), str) else ""
    name = CONTROL_CHARS_RE.sub(" ", raw_name).strip()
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

    if len(email) > 120 or not EMAIL_RE.match(email):
        raise ValidationError("Please provide a valid email address")

    validate_new_password(password)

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

    is_registered_by_responsabile = bool(
        actor is not None
        and getattr(actor, "is_authenticated", False)
        and getattr(actor, "is_responsabile", False)
    )
    must_change_password = is_registered_by_responsabile or not is_first_user

    new_user = User(
        name=name,
        email=email,
        color=raw_color if has_custom_color else FALLBACK_COLOR,
        role=role,
        must_change_password=must_change_password,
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

    if len(password) > MAX_LOGIN_PASSWORD_INPUT_LENGTH:
        raise UnauthorizedError("Invalid email or password")

    user = db.session.scalar(db.select(User).where(User.email == email))
    if not user:
        check_password_hash(_DUMMY_PASSWORD_HASH, password)
        raise UnauthorizedError("Invalid email or password")

    if not user.check_password(password):
        raise UnauthorizedError("Invalid email or password")

    return user, remember
