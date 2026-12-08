from flask import Blueprint, jsonify, request
from flask_login import current_user, login_required
from extensions import limiter
from services import event_service

events_bp = Blueprint("events", __name__, url_prefix="/api/events")


@events_bp.route("", methods=["GET"])
@login_required
def get_events():
    return jsonify(event_service.list_approved_events()), 200


@events_bp.route("", methods=["POST"])
@login_required
@limiter.limit("20 per minute")
def create_event():
    data = request.get_json(silent=True)
    result, is_request = event_service.create_event_or_request(current_user, data)
    return jsonify(result), (202 if is_request else 201)


@events_bp.route("/<int:event_id>", methods=["PUT"])
@login_required
def update_event(event_id: int):
    data = request.get_json(silent=True)
    return jsonify(event_service.update_event(event_id, current_user, data)), 200


@events_bp.route("/<int:event_id>", methods=["DELETE"])
@login_required
def delete_event(event_id: int):
    event_service.delete_event(event_id, current_user)
    return jsonify({"message": "Evento eliminato con successo.", "id": event_id}), 200
