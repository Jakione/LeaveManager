from flask import Blueprint, jsonify, request, session
from flask_limiter.util import get_remote_address
from flask_login import current_user, login_required, login_user, logout_user
from extensions import get_login_email_rate_limit_key, limiter
from services import auth_service
from utils.decorators import responsabile_required
from utils.errors import UnauthorizedError

auth_bp = Blueprint("auth", __name__, url_prefix="/api")


@auth_bp.route("/register", methods=["POST"])
@responsabile_required
@limiter.limit("10 per minute")
def register():
    data = request.get_json(silent=True)
    user_dict = auth_service.register_user(data, actor=current_user)
    return (
        jsonify(
            {
                "message": "Utente registrato con successo.",
                "user": user_dict,
            }
        ),
        201,
    )


@auth_bp.route("/login", methods=["POST"])
@limiter.limit("5 per minute", key_func=get_remote_address)
@limiter.limit("5 per minute; 20 per hour", key_func=get_login_email_rate_limit_key)
def login():
    data = request.get_json(silent=True)
    user, remember = auth_service.authenticate_user(data)
    session.clear()
    login_user(user, remember=remember and not user.must_change_password)
    return (
        jsonify(
            {
                "message": "Accesso effettuato con successo.",
                "user": auth_service.serialize_authenticated_user(user),
            }
        ),
        200,
    )


@auth_bp.route("/logout", methods=["POST"])
@login_required
def logout():
    session.clear()
    logout_user()
    return jsonify({"message": "Logout effettuato con successo."}), 200


@auth_bp.route("/me", methods=["GET"])
def me():
    if not current_user.is_authenticated:
        raise UnauthorizedError("Non autenticato.")
    return jsonify({"user": auth_service.serialize_authenticated_user(current_user)}), 200
