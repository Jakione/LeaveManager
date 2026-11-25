import os
from datetime import date
from flask import Flask, jsonify, request, session
from flask_cors import CORS
from flask_migrate import Migrate
from flask_login import (
    LoginManager,
    current_user,
    login_required,
    login_user,
    logout_user,
)
from sqlalchemy.exc import IntegrityError
from models import db, User, Event, VALID_EVENT_TYPES
from user_color import FALLBACK_COLOR, HEX_COLOR_RE, get_default_color


app = Flask(__name__)
cors = CORS(app, origins=["http://localhost:5173"], supports_credentials=True)
login_manager = LoginManager()

app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get(
    "DATABASE_URL",
    "postgresql://leavemanager_user:LeaveMenager2026@localhost/leavemanager",
)
app.config["SECRET_KEY"] = "My-dev-very-strong-key"


login_manager.init_app(app)
db.init_app(app)
migrate = Migrate(app, db)


def parse_event_payload(data):
    if not isinstance(data, dict):
        return None, "Invalid JSON payload"

    raw_title = data.get("title")
    title = raw_title.strip() if isinstance(raw_title, str) else ""
    if not title:
        return None, "Title is required"
    if len(title) > 200:
        return None, "Title must be 200 characters or fewer"

    raw_start = data.get("startDate")
    raw_end = data.get("endDate")
    if not isinstance(raw_start, str) or not isinstance(raw_end, str):
        return None, "startDate and endDate must be ISO date strings (YYYY-MM-DD)"

    try:
        start_date = date.fromisoformat(raw_start.strip())
        end_date = date.fromisoformat(raw_end.strip())
    except ValueError:
        return None, "startDate and endDate must be valid ISO dates (YYYY-MM-DD)"

    if end_date < start_date:
        return None, "endDate cannot be earlier than startDate"

    raw_event_type = data.get("eventType")
    if raw_event_type is None or raw_event_type == "":
        event_type = "ferie"
    elif isinstance(raw_event_type, str):
        event_type = raw_event_type.strip().lower()
    else:
        return None, "eventType must be 'ferie', 'permesso', or 'malattia'"

    if event_type not in VALID_EVENT_TYPES:
        return None, "eventType must be 'ferie', 'permesso', or 'malattia'"

    return {
        "title": title,
        "start_date": start_date,
        "end_date": end_date,
        "event_type": event_type,
    }, None


@app.route("/api/events", methods=["GET"])
@login_required
def events():
    all_events = db.session.scalars(db.select(Event)).all()
    return jsonify([event.to_dict() for event in all_events])


@app.route("/api/events", methods=["POST"])
@login_required
def create_event():
    data = request.get_json(silent=True) or {}
    payload, error = parse_event_payload(data)
    if error:
        return jsonify({"error": error}), 400

    new_event = Event(
        title=payload["title"],
        start_date=payload["start_date"],
        end_date=payload["end_date"],
        event_type=payload["event_type"],
        user_id=current_user.id,
    )

    db.session.add(new_event)
    db.session.commit()

    return jsonify(new_event.to_dict()), 201


@app.route("/api/events/<int:event_id>", methods=["PUT"])
@login_required
def update_event(event_id):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404

    if event.user_id != current_user.id:
        return jsonify({"error": "You can only edit your own events"}), 403

    data = request.get_json(silent=True) or {}
    payload, error = parse_event_payload(data)
    if error:
        return jsonify({"error": error}), 400

    event.title = payload["title"]
    event.start_date = payload["start_date"]
    event.end_date = payload["end_date"]
    event.event_type = payload["event_type"]
    db.session.commit()

    return jsonify(event.to_dict()), 200


@app.route("/api/events/<int:event_id>", methods=["DELETE"])
@login_required
def delete_event(event_id):
    event = db.session.get(Event, event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404

    if event.user_id != current_user.id:
        return jsonify({"error": "You can only delete your own events"}), 403

    db.session.delete(event)
    db.session.commit()

    return jsonify({"message": "Event deleted successfully", "id": event_id}), 200


@app.route("/api/users", methods=["GET"])
@login_required
def users():
    rows = db.session.execute(
        db.select(User.id, User.name, User.color)
    ).all()
    return jsonify(
        [
            {
                "userId": user_id,
                "name": name,
                "color": color or get_default_color(user_id),
            }
            for user_id, name, color in rows
        ]
    )


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json(silent=True) or {}
    name = (data.get("name") or "").strip()
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    raw_color = (data.get("color") or "").strip()

    if not name or not email or not password:
        return jsonify({"error": "Name, email and password are required"}), 400

    existing_user = db.session.scalar(db.select(User).where(User.email == email))
    if existing_user:
        return jsonify({"error": "Email already registered"}), 409

    has_custom_color = bool(HEX_COLOR_RE.match(raw_color))
    new_user = User(
        name=name,
        email=email,
        color=raw_color if has_custom_color else FALLBACK_COLOR,
    )
    new_user.set_password(password)

    try:
        db.session.add(new_user)
        db.session.flush()
        if not has_custom_color:
            new_user.color = get_default_color(new_user.id)
        db.session.commit()
    except IntegrityError:
        db.session.rollback()
        return jsonify({"error": "Email already registered"}), 409

    return (
        jsonify(
            {
                "message": "User registered successfully",
                "user": {
                    **new_user.to_dict(),
                    "email": new_user.email,
                },
            }
        ),
        201,
    )


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    email = (data.get("email") or "").strip().lower()
    password = data.get("password") or ""
    remember = bool(data.get("remember", False))

    if not email or not password:
        return jsonify({"error": "Email and password are required"}), 400

    user = db.session.scalar(db.select(User).where(User.email == email))
    if not user or not user.check_password(password):
        return jsonify({"error": "Invalid email or password"}), 401

    login_user(user, remember=remember)

    return (
        jsonify(
            {
                "message": "Logged in successfully",
                "user": {
                    **user.to_dict(),
                    "email": user.email,
                },
            }
        ),
        200,
    )


@app.route("/api/logout", methods=["POST"])
@login_required
def logout():
    session.clear()
    logout_user()
    return jsonify({"message": "Logged out successfully"}), 200


@app.route("/api/me", methods=["GET"])
def me():
    if not current_user.is_authenticated:
        return jsonify({"error": "Unauthorized"}), 401

    return (
        jsonify(
            {
                "user": {
                    **current_user.to_dict(),
                    "email": current_user.email,
                }
            }
        ),
        200,
    )


@login_manager.user_loader
def load_user(user_id):
    try:
        return db.session.get(User, int(user_id))
    except (TypeError, ValueError):
        return None


@login_manager.unauthorized_handler
def unauthorized():
    return jsonify({"error": "Unauthorized"}), 401



if __name__ == "__main__":
    app.run(debug=True, port=8080)