from flask import Blueprint, jsonify, request, session
from flask_login import current_user, login_required, login_user
from extensions import db, limiter
from models import User
from services import auth_service, user_service
from utils.decorators import responsabile_required

users_bp = Blueprint("users", __name__, url_prefix="/api/users")


@users_bp.route("", methods=["GET"])
@login_required
def get_users():
    return jsonify(user_service.list_users()), 200


@users_bp.route("/colors", methods=["GET"])
@responsabile_required
def get_default_user_colors():
    return jsonify({"defaultColors": user_service.get_default_colors()}), 200


@users_bp.route("/<int:user_id>/role", methods=["PUT", "PATCH"])
@responsabile_required
def update_user_role(user_id: int):
    data = request.get_json(silent=True)
    actor_id = current_user.id
    previous_version = current_user.session_version or 1
    updated_user = user_service.update_user_role(user_id, data)
    if actor_id == user_id:
        refreshed_actor = db.session.get(User, actor_id)
        if (
            refreshed_actor is not None
            and (refreshed_actor.session_version or 1) != previous_version
        ):
            session.clear()
            login_user(refreshed_actor)
    return jsonify({"user": updated_user}), 200


@users_bp.route("/<int:user_id>/color", methods=["PUT", "PATCH"])
@responsabile_required
def update_user_color(user_id: int):
    data = request.get_json(silent=True)
    return jsonify({"user": user_service.update_user_color(user_id, data)}), 200


@users_bp.route("/me/notifications", methods=["PATCH"])
@login_required
def update_my_notification_preferences():
    data = request.get_json(silent=True)
    preferences = user_service.update_notification_preferences(current_user, data)
    return jsonify({"notificationPreferences": preferences}), 200


@users_bp.route("/me/password", methods=["PATCH", "POST"])
@login_required
@limiter.limit("10 per minute")
def change_my_password():
    data = request.get_json(silent=True)
    actor = current_user._get_current_object()
    updated_user = user_service.change_user_password(actor, data)
    session.clear()
    login_user(updated_user)
    return (
        jsonify(
            {
                "message": "Password aggiornata con successo",
                "user": auth_service.serialize_authenticated_user(updated_user),
            }
        ),
        200,
    )

