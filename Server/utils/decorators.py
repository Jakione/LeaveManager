from functools import wraps
from flask_login import current_user, login_required
from utils.errors import ForbiddenError


def responsabile_required(fn):
    @wraps(fn)
    @login_required
    def wrapper(*args, **kwargs):
        if not current_user.is_responsabile:
            raise ForbiddenError(
                "Forbidden: only users with role 'responsabile' can perform this action"
            )
        return fn(*args, **kwargs)

    return wrapper
