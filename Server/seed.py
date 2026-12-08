from extensions import db
from main import create_app
from models import AppSettings, User
from utils.user_color import FALLBACK_COLOR, get_default_color

DEMO_ADMIN_NAME = "Mario Rossi"
DEMO_ADMIN_EMAIL = "admin@leavemanager.local"
DEMO_ADMIN_PASSWORD = "Password123!"


def seed_database() -> None:
    app = create_app({"SCHEDULER_ENABLED": False})

    with app.app_context():
        AppSettings.get_solo()

        admin = db.session.scalar(
            db.select(User).where(User.email == DEMO_ADMIN_EMAIL)
        )
        if admin is None:
            admin = User(
                name=DEMO_ADMIN_NAME,
                email=DEMO_ADMIN_EMAIL,
                color=FALLBACK_COLOR,
                role="responsabile",
                must_change_password=False,
            )
            admin.set_password(DEMO_ADMIN_PASSWORD)
            db.session.add(admin)
            db.session.flush()
            admin.color = get_default_color(admin.id)
            print(f"Creato utente responsabile: {admin.email}")
        else:
            print(f"Utente responsabile gia presente: {admin.email}")

        db.session.commit()
        print("Seed completato.")
        print(f"Credenziali di accesso -> Email: {DEMO_ADMIN_EMAIL} | Password: {DEMO_ADMIN_PASSWORD}")


if __name__ == "__main__":
    seed_database()
