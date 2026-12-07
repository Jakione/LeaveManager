from datetime import datetime, timezone
from flask_login import UserMixin
from werkzeug.security import check_password_hash, generate_password_hash
from extensions import db
from utils.user_color import get_default_color

VALID_EVENT_TYPES = ("ferie", "permesso", "malattia")
VALID_USER_ROLES = ("responsabile", "dipendente")
VALID_REQUEST_TYPES = ("create", "update", "delete")
VALID_REQUEST_STATUSES = ("pending", "approved", "rejected")

NOTIFICATION_PREFERENCE_FIELDS = {
    "requestCreated": "notify_request_created",
    "requestApproved": "notify_request_approved",
    "requestRejected": "notify_request_rejected",
    "autoApproved": "notify_auto_approved",
    "upcomingEvent": "notify_upcoming_event",
}


class User(UserMixin, db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(120), unique=True, nullable=False)
    password_hash = db.Column(db.String(256), nullable=False)
    color = db.Column(db.String(7), nullable=False)
    role = db.Column(
        db.String(20),
        nullable=False,
        default="dipendente",
        server_default="dipendente",
    )
    must_change_password = db.Column(
        db.Boolean,
        nullable=False,
        default=False,
        server_default=db.false(),
    )
    session_version = db.Column(
        db.Integer,
        nullable=False,
        default=1,
        server_default="1",
    )
    google_refresh_token = db.Column(db.Text, nullable=True)
    google_email = db.Column(db.String(255), nullable=True)
    notify_request_created = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true(),
    )
    notify_request_approved = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true(),
    )
    notify_request_rejected = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true(),
    )
    notify_auto_approved = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true(),
    )
    notify_upcoming_event = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true(),
    )

    events = db.relationship(
        "Event", back_populates="user", cascade="all, delete-orphan"
    )
    requests = db.relationship(
        "Request",
        foreign_keys="Request.user_id",
        back_populates="user",
        cascade="all, delete-orphan",
    )
    reviewed_requests = db.relationship(
        "Request",
        foreign_keys="Request.reviewed_by_id",
        back_populates="reviewed_by",
    )

    @property
    def is_responsabile(self) -> bool:
        return self.role == "responsabile"

    def get_id(self) -> str:
        return f"{self.id}:{self.session_version or 1}"

    def set_password(self, password: str) -> None:
        self.password_hash = generate_password_hash(password)

    def check_password(self, password: str) -> bool:
        if not self.password_hash:
            return False
        return check_password_hash(self.password_hash, password)

    def get_notification_preferences(self) -> dict[str, bool]:
        return {
            key: True if getattr(self, attr) is None else bool(getattr(self, attr))
            for key, attr in NOTIFICATION_PREFERENCE_FIELDS.items()
        }

    def to_dict(self, *, include_private: bool = False):
        data = {
            "userId": self.id,
            "name": self.name,
            "color": self.color or get_default_color(self.id),
            "role": self.role or "dipendente",
        }
        if include_private:
            data["email"] = self.email
            data["mustChangePassword"] = bool(self.must_change_password)
            data["googleConnected"] = bool(self.google_refresh_token)
            data["googleEmail"] = self.google_email
            data["notificationPreferences"] = self.get_notification_preferences()
        return data


class Event(db.Model):
    __tablename__ = "events"

    id = db.Column(db.Integer, primary_key=True)
    title = db.Column(db.String(200), nullable=False)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    start_time = db.Column(db.Time, nullable=True)
    end_time = db.Column(db.Time, nullable=True)
    event_type = db.Column(
        db.String(20), nullable=False, default="ferie", server_default="ferie"
    )
    last_reminder_sent_at = db.Column(db.Date, nullable=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False)

    user = db.relationship("User", back_populates="events")
    requests = db.relationship("Request", back_populates="event")

    def to_dict(self):
        return {
            "id": self.id,
            "title": self.title,
            "userId": self.user_id,
            "user": self.user.name,
            "startDate": self.start_date.isoformat(),
            "endDate": self.end_date.isoformat(),
            "startTime": self.start_time.strftime("%H:%M") if self.start_time else None,
            "endTime": self.end_time.strftime("%H:%M") if self.end_time else None,
            "eventType": self.event_type or "ferie",
        }


class Request(db.Model):
    __tablename__ = "requests"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    event_id = db.Column(
        db.Integer,
        db.ForeignKey("events.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    request_type = db.Column(
        db.String(20),
        nullable=False,
        default="create",
        server_default="create",
    )
    title = db.Column(db.String(200), nullable=False)
    start_date = db.Column(db.Date, nullable=False)
    end_date = db.Column(db.Date, nullable=False)
    start_time = db.Column(db.Time, nullable=True)
    end_time = db.Column(db.Time, nullable=True)
    event_type = db.Column(
        db.String(20),
        nullable=False,
        default="ferie",
        server_default="ferie",
    )
    status = db.Column(
        db.String(20),
        nullable=False,
        default="pending",
        server_default="pending",
        index=True,
    )
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        server_default=db.func.now(),
    )
    reviewed_by_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    reviewed_at = db.Column(db.DateTime(timezone=True), nullable=True)

    user = db.relationship(
        "User",
        foreign_keys=[user_id],
        back_populates="requests",
    )
    event = db.relationship("Event", back_populates="requests")
    reviewed_by = db.relationship(
        "User",
        foreign_keys=[reviewed_by_id],
        back_populates="reviewed_requests",
    )

    def to_dict(self):
        return {
            "id": self.id,
            "userId": self.user_id,
            "user": self.user.name if self.user else None,
            "userColor": (
                self.user.color or get_default_color(self.user_id)
                if self.user
                else get_default_color(self.user_id)
            ),
            "eventId": self.event_id,
            "requestType": self.request_type or "create",
            "title": self.title,
            "startDate": self.start_date.isoformat(),
            "endDate": self.end_date.isoformat(),
            "startTime": self.start_time.strftime("%H:%M") if self.start_time else None,
            "endTime": self.end_time.strftime("%H:%M") if self.end_time else None,
            "eventType": self.event_type or "ferie",
            "status": self.status or "pending",
            "createdAt": self.created_at.isoformat() if self.created_at else None,
            "reviewedById": self.reviewed_by_id,
            "reviewedBy": (
                self.reviewed_by.name
                if self.reviewed_by
                else (
                    "Silenzio assenso"
                    if self.status == "approved" and self.reviewed_at
                    else None
                )
            ),
            "reviewedAt": self.reviewed_at.isoformat() if self.reviewed_at else None,
        }


class AppSettings(db.Model):
    __tablename__ = "app_settings"

    id = db.Column(db.Integer, primary_key=True)
    requests_enabled = db.Column(
        db.Boolean,
        nullable=False,
        default=True,
        server_default=db.true(),
    )
    auto_approve_enabled = db.Column(
        db.Boolean,
        nullable=False,
        default=False,
        server_default=db.false(),
    )
    auto_approve_days = db.Column(
        db.Integer,
        nullable=False,
        default=3,
        server_default="3",
    )
    updated_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        onupdate=lambda: datetime.now(timezone.utc),
        server_default=db.func.now(),
    )

    @classmethod
    def get_solo(cls):
        settings = db.session.get(cls, 1)
        if settings is None:
            settings = cls(
                id=1,
                requests_enabled=True,
                auto_approve_enabled=False,
                auto_approve_days=3,
            )
            db.session.add(settings)
            db.session.commit()
        return settings

    def to_dict(self):
        return {
            "requestsEnabled": bool(self.requests_enabled),
            "autoApproveEnabled": bool(self.auto_approve_enabled),
            "autoApproveDays": int(self.auto_approve_days or 3),
            "updatedAt": self.updated_at.isoformat() if self.updated_at else None,
        }