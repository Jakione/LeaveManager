from sqlalchemy.exc import IntegrityError
from extensions import db
from models import User
from utils.errors import ConflictError, UnauthorizedError, ValidationError
from utils.user_color import FALLBACK_COLOR, HEX_COLOR_RE, get_default_color


def serialize_authenticated_user(user: User) -> dict:
    return {
        **user.to_dict(),
        "email": user.email,
    }


def register_user(data) -> dict:
    payload = data if isinstance(data, dict) else {}
    name = (payload.get("name") or "").strip() if isinstance(payload.get("name"), str) else ""
    email = (
        (payload.get("email") or "").strip().lower()
        if isinstance(payload.get("email"), str)
        else ""
    )
    password = payload.get("password") if isinstance(payload.get("password"), str) else ""
    raw_color = (
        (payload.get("color") or "").strip()
        if isinstance(payload.get("color"), str)
        else ""
    )

    if not name or not email or not password:
        raise ValidationError("Name, email and password are required")

    existing_user = db.session.scalar(db.select(User).where(User.email == email))
    if existing_user:
        raise ConflictError("Email already registered")

    is_first_user = (db.session.scalar(db.select(db.func.count(User.id))) or 0) == 0
    has_custom_color = bool(HEX_COLOR_RE.match(raw_color))

    new_user = User(
        name=name,
        email=email,
        color=raw_color if has_custom_color else FALLBACK_COLOR,
        role="responsabile" if is_first_user else "dipendente",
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
