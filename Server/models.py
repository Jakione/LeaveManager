from flask_sqlalchemy import SQLAlchemy
from user_color import get_default_color

db = SQLAlchemy()


class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    color = db.Column(db.String(7), nullable=True)

    events = db.relationship(
        "Event", back_populates="user", cascade="all, delete-orphan"
    )

    def to_dict(self):
        return {
            "userId": self.id,
            "name": self.name,
            "color": self.color or get_default_color(self.id),
        }


class Event(db.Model):
    __tablename__ = "events"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    user = db.relationship("User", back_populates="events")

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "userId": self.user_id,
            "user": self.user.name,
            "startDate": self.start_date.isoformat(),
            "endDate": self.end_date.isoformat(),
        }