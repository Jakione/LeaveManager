import re
import secrets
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
_DUMMY_PASSWORD_HASH = generate_password_hash(secrets.token_urlsafe(32))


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


def _create_user_account(
    *,
    name: str,
    email: str,
    password: str,
    role: str,
    color: str = "",
    must_change_password: bool = True,
) -> User:
    cleaned_name = CONTROL_CHARS_RE.sub(" ", name).strip() if isinstance(name, str) else ""
    cleaned_email = email.strip().lower() if isinstance(email, str) else ""
    cleaned_password = password if isinstance(password, str) else ""
    cleaned_role = role.strip().lower() if isinstance(role, str) else ""
    cleaned_color = color.strip() if isinstance(color, str) else ""

    if not cleaned_name or not cleaned_email or not cleaned_password:
        raise ValidationError("Name, email and password are required")

    if len(cleaned_name) > 100:
        raise ValidationError("Name must be 100 characters or fewer")

    if len(cleaned_email) > 120 or not EMAIL_RE.match(cleaned_email):
        raise ValidationError("Please provide a valid email address")

    validate_new_password(cleaned_password)

    if cleaned_role not in VALID_USER_ROLES:
        raise ValidationError("role must be 'responsabile' or 'dipendente'")

    has_custom_color = bool(HEX_COLOR_RE.match(cleaned_color))
    if cleaned_color and not has_custom_color:
        raise ValidationError("color must be a valid hex color (#RRGGBB)")

    existing_user = db.session.scalar(
        db.select(User).where(User.email == cleaned_email)
    )
    if existing_user:
        raise ConflictError("Email already registered")

    new_user = User(
        name=cleaned_name,
        email=cleaned_email,
        color=cleaned_color if has_custom_color else FALLBACK_COLOR,
        role=cleaned_role,
        must_change_password=must_change_password,
    )
    new_user.set_password(cleaned_password)

    try:
        db.session.add(new_user)
        db.session.flush()
        if not has_custom_color:
            new_user.color = get_default_color(new_user.id)
        db.session.commit()
    except IntegrityError as exc:
        db.session.rollback()
        raise ConflictError("Email already registered") from exc

    return new_user


def register_user(data, *, actor=None) -> dict:
    if actor is None or not getattr(actor, "is_authenticated", False):
        raise UnauthorizedError("Unauthorized")
    if not getattr(actor, "is_responsabile", False):
        raise ForbiddenError(
            "Forbidden: only users with role 'responsabile' can perform this action"
        )

    payload = data if isinstance(data, dict) else {}
    name = payload.get("name") if isinstance(payload.get("name"), str) else ""
    email = payload.get("email") if isinstance(payload.get("email"), str) else ""
    password = payload.get("password") if isinstance(payload.get("password"), str) else ""
    raw_role = payload.get("role")
    if raw_role is None or raw_role == "":
        role = "dipendente"
    elif isinstance(raw_role, str):
        role = raw_role
    else:
        raise ValidationError("role must be 'responsabile' or 'dipendente'")
    color = payload.get("color") if isinstance(payload.get("color"), str) else ""

    new_user = _create_user_account(
        name=name,
        email=email,
        password=password,
        role=role,
        color=color,
        must_change_password=True,
    )
    return serialize_authenticated_user(new_user)


def create_admin_user(
    *,
    name: str,
    email: str,
    password: str,
    must_change_password: bool = False,
) -> dict:
    new_user = _create_user_account(
        name=name,
        email=email,
        password=password,
        role="responsabile",
        must_change_password=must_change_password,
    )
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
