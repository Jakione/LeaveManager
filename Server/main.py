import os
from flask import Flask, jsonify
from flask_cors import CORS
from flask_migrate import Migrate
from models import db, User, Event


app = Flask(__name__)
cors = CORS(app, origins="*")

app.config["SQLALCHEMY_DATABASE_URI"] = os.environ.get(
    "DATABASE_URL",
    "postgresql://leavemanager_user:LeaveMenager2026@localhost/leavemanager",
)

db.init_app(app)
migrate = Migrate(app, db)


@app.route("/api/events", methods=["GET"])
def events():
    all_events = db.session.scalars(db.select(Event)).all()
    return jsonify([event.to_dict() for event in all_events])


@app.route("/api/users", methods=["GET"])
def users():
    all_users = db.session.scalars(db.select(User)).all()
    return jsonify([user.to_dict() for user in all_users])


if __name__ == "__main__":
    app.run(debug=True, port=8080)