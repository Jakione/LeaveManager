from flask import Blueprint, jsonify, request
from flask_login import login_required
from services import user_service
from utils.decorators import responsabile_required

users_bp = Blueprint("users", __name__, url_prefix="/api/users")


@users_bp.route("", methods=["GET"])
@login_required
def get_users():
    return jsonify(user_service.list_users()), 200


@users_bp.route("/<int:user_id>/role", methods=["PUT", "PATCH"])
@responsabile_required
def update_user_role(user_id: int):
    data = request.get_json(silent=True)
    return jsonify({"user": user_service.update_user_role(user_id, data)}), 200
