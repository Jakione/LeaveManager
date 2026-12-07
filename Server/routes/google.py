from flask import Blueprint, jsonify, redirect, request, session
from flask_login import current_user, login_required
from extensions import limiter
from services import auth_service, google_calendar

google_bp = Blueprint("google", __name__, url_prefix="/api/google")

OAUTH_STATE_SESSION_KEY = "google_oauth_state"
OAUTH_VERIFIER_SESSION_KEY = "google_oauth_code_verifier"
OAUTH_USER_ID_SESSION_KEY = "google_oauth_user_id"


@google_bp.route("/connect", methods=["GET"])
@login_required
def connect():
    authorization_url, state, code_verifier = google_calendar.create_authorization_url()
    session[OAUTH_STATE_SESSION_KEY] = state
    session[OAUTH_VERIFIER_SESSION_KEY] = code_verifier
    session[OAUTH_USER_ID_SESSION_KEY] = current_user.id
    return redirect(authorization_url)


@google_bp.route("/callback", methods=["GET"])
@login_required
def callback():
    saved_state = session.pop(OAUTH_STATE_SESSION_KEY, None)
    saved_code_verifier = session.pop(OAUTH_VERIFIER_SESSION_KEY, None)
    saved_user_id = session.pop(OAUTH_USER_ID_SESSION_KEY, None)

    redirect_url = google_calendar.handle_oauth_callback(
        user=current_user,
        authorization_response_url=request.url,
        query_state=request.args.get("state"),
        saved_state=saved_state,
        saved_code_verifier=saved_code_verifier,
        saved_user_id=saved_user_id,
        oauth_error=request.args.get("error"),
    )
    return redirect(redirect_url)


@google_bp.route("/disconnect", methods=["POST"])
@login_required
def disconnect():
    google_calendar.disconnect_google_account(current_user)
    return (
        jsonify(
            {
                "message": "Google account disconnected successfully",
                "user": auth_service.serialize_authenticated_user(current_user),
            }
        ),
        200,
    )


@google_bp.route("/events", methods=["GET"])
@login_required
@limiter.limit("30 per minute")
def get_google_events():
    events = google_calendar.list_google_calendar_events(
        user=current_user,
        raw_start=request.args.get("start"),
        raw_end=request.args.get("end"),
    )
    return jsonify(events), 200
