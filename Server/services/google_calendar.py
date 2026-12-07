from datetime import datetime, timedelta, timezone
import re
import secrets
from urllib.parse import urlencode
import requests
from cryptography.fernet import Fernet, InvalidToken
from flask import current_app
from google.auth.exceptions import RefreshError
from google.oauth2.credentials import Credentials
from google_auth_oauthlib.flow import Flow
from googleapiclient.discovery import build
from googleapiclient.errors import HttpError
from extensions import db
from models import User
from utils.errors import ServiceError, ValidationError

GOOGLE_AUTH_URI = "https://accounts.google.com/o/oauth2/auth"
GOOGLE_TOKEN_URI = "https://oauth2.googleapis.com/token"
GOOGLE_REVOKE_URI = "https://oauth2.googleapis.com/revoke"
GOOGLE_USERINFO_URI = "https://openidconnect.googleapis.com/v1/userinfo"

GOOGLE_OAUTH_SCOPES = [
    "openid",
    "https://www.googleapis.com/auth/userinfo.email",
    "https://www.googleapis.com/auth/calendar.events.readonly",
]

MAX_GOOGLE_EVENTS_RANGE_DAYS = 400


def _get_fernet() -> Fernet:
    raw_key = (current_app.config.get("FERNET_KEY") or "").strip()
    if not raw_key:
        raise ServiceError(
            "FERNET_KEY non configurata sul server.",
            status_code=500,
        )
    try:
        return Fernet(raw_key.encode("utf-8"))
    except (ValueError, TypeError) as exc:
        raise ServiceError(
            "FERNET_KEY non valida: deve essere una chiave base64 url-safe da 32 byte.",
            status_code=500,
        ) from exc


def encrypt_refresh_token(refresh_token: str) -> str:
    return _get_fernet().encrypt(refresh_token.encode("utf-8")).decode("utf-8")


def decrypt_refresh_token(encrypted_token: str) -> str:
    try:
        return _get_fernet().decrypt(encrypted_token.encode("utf-8")).decode("utf-8")
    except InvalidToken as exc:
        raise ServiceError(
            "Impossibile decifrare il token Google salvato.",
            status_code=500,
        ) from exc


def _build_oauth_flow(
    *,
    state: str | None = None,
    code_verifier: str | None = None,
) -> Flow:
    client_id = (current_app.config.get("GOOGLE_CLIENT_ID") or "").strip()
    client_secret = (current_app.config.get("GOOGLE_CLIENT_SECRET") or "").strip()
    redirect_uri = (
        current_app.config.get("GOOGLE_REDIRECT_URI")
        or "http://localhost:8080/api/google/callback"
    ).strip()

    if not client_id or not client_secret:
        raise ServiceError(
            "Credenziali Google OAuth (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) non configurate.",
            status_code=500,
        )

    client_config = {
        "web": {
            "client_id": client_id,
            "client_secret": client_secret,
            "auth_uri": GOOGLE_AUTH_URI,
            "token_uri": GOOGLE_TOKEN_URI,
            "redirect_uris": [redirect_uri],
        }
    }

    kwargs: dict = {"redirect_uri": redirect_uri}
    if state is not None:
        kwargs["state"] = state
    if code_verifier is not None:
        kwargs["code_verifier"] = code_verifier
        kwargs["autogenerate_code_verifier"] = False

    return Flow.from_client_config(
        client_config,
        scopes=GOOGLE_OAUTH_SCOPES,
        **kwargs,
    )


def build_frontend_redirect_url(**query_params: str) -> str:
    frontend_base = (
        current_app.config.get("FRONTEND_URL") or "http://localhost:5173"
    ).rstrip("/")
    if not query_params:
        return f"{frontend_base}/"
    return f"{frontend_base}/?{urlencode(query_params)}"


def create_authorization_url() -> tuple[str, str, str | None]:
    flow = _build_oauth_flow()
    authorization_url, state = flow.authorization_url(
        access_type="offline",
        prompt="consent",
    )
    return authorization_url, state, flow.code_verifier


def _fetch_google_email(access_token: str | None) -> str | None:
    if not access_token:
        return None
    try:
        response = requests.get(
            GOOGLE_USERINFO_URI,
            headers={"Authorization": f"Bearer {access_token}"},
            timeout=10,
        )
        if response.ok:
            data = response.json()
            email = data.get("email")
            if isinstance(email, str) and email.strip():
                return email.strip()
    except requests.RequestException:
        current_app.logger.warning(
            "Impossibile recuperare l'indirizzo email Google tramite userinfo.",
            exc_info=True,
        )
    return None


def handle_oauth_callback(
    *,
    user: User,
    authorization_response_url: str,
    query_state: str | None,
    saved_state: str | None,
    saved_code_verifier: str | None,
    saved_user_id: int | None,
    oauth_error: str | None = None,
) -> str:
    if (
        not saved_state
        or not query_state
        or not secrets.compare_digest(str(saved_state), str(query_state))
    ):
        raise ValidationError("Parametro OAuth 'state' mancante o non valido.")

    if saved_user_id is not None and saved_user_id != user.id:
        raise ValidationError("Sessione utente OAuth non corrispondente.")

    if oauth_error:
        return build_frontend_redirect_url(google="error", reason=oauth_error)

    flow = _build_oauth_flow(
        state=saved_state,
        code_verifier=saved_code_verifier,
    )

    try:
        flow.fetch_token(authorization_response=authorization_response_url)
    except Exception as exc:
        current_app.logger.warning(
            "Scambio del codice OAuth con Google fallito.",
            exc_info=True,
        )
        oauth_err_code = getattr(exc, "error", None)
        detail = f" ({oauth_err_code})" if oauth_err_code else ""
        raise ValidationError(
            f"Impossibile completare l'autenticazione con Google{detail}."
        ) from exc

    credentials = flow.credentials
    if credentials.refresh_token:
        user.google_refresh_token = encrypt_refresh_token(credentials.refresh_token)
    elif not user.google_refresh_token:
        raise ValidationError(
            "Google non ha restituito un refresh_token. Riprova ad autorizzare l'applicazione."
        )

    google_email = _fetch_google_email(credentials.token)
    if google_email:
        user.google_email = google_email

    db.session.commit()
    return build_frontend_redirect_url(google="connected")


def disconnect_google_account(user: User) -> None:
    if user.google_refresh_token:
        try:
            plain_token = decrypt_refresh_token(user.google_refresh_token)
            revoke_res = requests.post(
                GOOGLE_REVOKE_URI,
                data={"token": plain_token},
                headers={"Content-Type": "application/x-www-form-urlencoded"},
                timeout=5,
            )
            if not revoke_res.ok:
                current_app.logger.warning(
                    "Revoca del token Google restituita con status %s.",
                    revoke_res.status_code,
                )
        except Exception:
            current_app.logger.warning(
                "Errore durante la revoca del token lato Google; procedo con la rimozione locale.",
                exc_info=True,
            )

    user.google_refresh_token = None
    user.google_email = None
    db.session.commit()


_UNENCODED_TZ_SPACE_RE = re.compile(r"(T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?) (\d{2}:\d{2})$")


def _parse_iso_to_rfc3339(raw_value: str | None, param_name: str) -> tuple[datetime, str]:
    if not isinstance(raw_value, str) or not raw_value.strip():
        raise ValidationError(
            f"Il parametro query '{param_name}' è obbligatorio (formato ISO 8601)."
        )

    cleaned = _UNENCODED_TZ_SPACE_RE.sub(r"\1+\2", raw_value.strip())
    try:
        parsed_dt = datetime.fromisoformat(cleaned)
    except ValueError as exc:
        raise ValidationError(
            f"Il parametro '{param_name}' deve essere una data/ora ISO 8601 valida."
        ) from exc

    if parsed_dt.tzinfo is None:
        parsed_dt = parsed_dt.replace(tzinfo=timezone.utc)

    rfc3339_str = parsed_dt.isoformat().replace("+00:00", "Z")
    return parsed_dt, rfc3339_str


def _serialize_google_event(item: dict) -> dict | None:
    if item.get("status") == "cancelled":
        return None

    raw_id = item.get("id")
    if not raw_id:
        return None

    start_info = item.get("start") or {}
    end_info = item.get("end") or {}

    is_all_day = "date" in start_info and "dateTime" not in start_info
    start_value = start_info.get("date") if is_all_day else start_info.get("dateTime")
    end_value = (
        end_info.get("date") if is_all_day else end_info.get("dateTime")
    ) or start_value

    if not start_value:
        return None

    summary = item.get("summary")
    title = (
        summary.strip()
        if isinstance(summary, str) and summary.strip()
        else "(Senza titolo)"
    )

    return {
        "id": f"gcal_{raw_id}",
        "title": title,
        "start": start_value,
        "end": end_value,
        "allDay": is_all_day,
        "editable": False,
        "classNames": ["google-calendar-event"],
        "extendedProps": {"source": "google"},
    }


def _clear_invalid_google_credentials(user: User) -> None:
    user.google_refresh_token = None
    user.google_email = None
    db.session.commit()


def list_google_calendar_events(
    user: User,
    raw_start: str | None,
    raw_end: str | None,
) -> list[dict]:
    if not user.google_refresh_token:
        return []

    start_dt, time_min = _parse_iso_to_rfc3339(raw_start, "start")
    end_dt, time_max = _parse_iso_to_rfc3339(raw_end, "end")
    if start_dt >= end_dt:
        raise ValidationError("Il parametro 'end' deve essere successivo a 'start'.")
    if (end_dt - start_dt) > timedelta(days=MAX_GOOGLE_EVENTS_RANGE_DAYS):
        raise ValidationError(
            f"L'intervallo temporale non può superare {MAX_GOOGLE_EVENTS_RANGE_DAYS} giorni."
        )

    client_id = (current_app.config.get("GOOGLE_CLIENT_ID") or "").strip()
    client_secret = (current_app.config.get("GOOGLE_CLIENT_SECRET") or "").strip()
    if not client_id or not client_secret:
        raise ServiceError(
            "Credenziali Google OAuth (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) non configurate.",
            status_code=500,
        )

    fernet = _get_fernet()
    try:
        refresh_token = fernet.decrypt(
            user.google_refresh_token.encode("utf-8")
        ).decode("utf-8")
    except InvalidToken:
        current_app.logger.warning(
            "Token Google illeggibile con la chiave corrente per user_id=%s; pulizia credenziali.",
            user.id,
        )
        _clear_invalid_google_credentials(user)
        return []

    creds = Credentials(
        token=None,
        refresh_token=refresh_token,
        token_uri=GOOGLE_TOKEN_URI,
        client_id=client_id,
        client_secret=client_secret,
        scopes=GOOGLE_OAUTH_SCOPES,
    )

    try:
        service = build("calendar", "v3", credentials=creds, cache_discovery=False)
        response = (
            service.events()
            .list(
                calendarId="primary",
                timeMin=time_min,
                timeMax=time_max,
                singleEvents=True,
                orderBy="startTime",
                maxResults=2500,
            )
            .execute()
        )
    except RefreshError:
        current_app.logger.warning(
            "RefreshError Google per user_id=%s (accesso revocato o scaduto); pulizia token nel DB.",
            user.id,
        )
        _clear_invalid_google_credentials(user)
        return []
    except HttpError as exc:
        if getattr(exc.resp, "status", None) == 401:
            current_app.logger.warning(
                "Risposta 401 da Google Calendar per user_id=%s; pulizia token nel DB.",
                user.id,
            )
            _clear_invalid_google_credentials(user)
            return []
        current_app.logger.error(
            "Errore API Google Calendar per user_id=%s: %s",
            user.id,
            exc,
        )
        raise ServiceError(
            "Impossibile recuperare gli eventi da Google Calendar.",
            status_code=502,
        ) from exc

    raw_items = response.get("items") or []
    events: list[dict] = []
    for item in raw_items:
        if isinstance(item, dict):
            mapped = _serialize_google_event(item)
            if mapped is not None:
                events.append(mapped)
    return events
