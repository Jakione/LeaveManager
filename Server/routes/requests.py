from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required
from extensions import limiter
from services import request_service
from utils.decorators import responsabile_required

requests_bp = Blueprint("requests", __name__, url_prefix="/api/requests")


@requests_bp.route("", methods=["GET"])
@login_required
def get_requests():
    status_filter = request.args.get("status")
    return jsonify(request_service.list_requests(current_user, status_filter)), 200


@requests_bp.route("", methods=["POST"])
@login_required
@limiter.limit("20 per minute")
def create_request():
    data = request.get_json(silent=True)
    return jsonify(request_service.create_request(current_user, data)), 201


@requests_bp.route("/<int:request_id>/approve", methods=["PATCH"])
@responsabile_required
def approve_request(request_id: int):
    return jsonify(request_service.approve_request(request_id, current_user)), 200


@requests_bp.route("/<int:request_id>/reject", methods=["PATCH"])
@responsabile_required
def reject_request(request_id: int):
    return jsonify(request_service.reject_request(request_id, current_user)), 200


@requests_bp.route("/<int:request_id>", methods=["PUT", "PATCH"])
@login_required
@limiter.limit("20 per minute")
def update_request(request_id: int):
    data = request.get_json(silent=True)
    return jsonify(request_service.update_request(request_id, current_user, data)), 200


@requests_bp.route("/<int:request_id>", methods=["DELETE"])
@login_required
def cancel_request(request_id: int):
    request_service.cancel_request(request_id, current_user)
    return jsonify({"message": "Richiesta annullata con successo.", "id": request_id}), 200
