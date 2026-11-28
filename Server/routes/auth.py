from flask import Blueprint, jsonify, request, session
from flask_login import current_user, login_required, login_user, logout_user
from services import auth_service
from utils.errors import UnauthorizedError

auth_bp = Blueprint("auth", __name__, url_prefix="/api")


@auth_bp.route("/register", methods=["POST"])
def register():
    data = request.get_json(silent=True)
    user_dict = auth_service.register_user(data, actor=current_user)
    return (
        jsonify(
            {
                "message": "User registered successfully",
                "user": user_dict,
            }
        ),
        201,
    )


@auth_bp.route("/login", methods=["POST"])
def login():
    data = request.get_json(silent=True)
    user, remember = auth_service.authenticate_user(data)
    login_user(user, remember=remember)
    return (
        jsonify(
            {
                "message": "Logged in successfully",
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
    return jsonify({"message": "Logged out successfully"}), 200


@auth_bp.route("/me", methods=["GET"])
def me():
    if not current_user.is_authenticated:
        raise UnauthorizedError("Unauthorized")
    return jsonify({"user": auth_service.serialize_authenticated_user(current_user)}), 200
