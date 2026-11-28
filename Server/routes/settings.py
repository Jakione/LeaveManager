from flask import Blueprint, jsonify, request
from flask_login import login_required
from services import request_service, settings_service
from utils.decorators import responsabile_required

settings_bp = Blueprint("settings", __name__, url_prefix="/api/settings")


@settings_bp.route("", methods=["GET"])
@login_required
def get_settings():
    return jsonify(settings_service.get_settings()), 200


@settings_bp.route("", methods=["PUT", "PATCH"])
@responsabile_required
def update_settings():
    data = request.get_json(silent=True)
    result = settings_service.update_settings(data)
    request_service.auto_approve_expired_requests()
    return jsonify(result), 200
