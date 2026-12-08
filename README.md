# LeaveManager

Full-stack web application for shared management of company leave, time off, and sick days, built with **Flask** (Python) and **PostgreSQL** on the backend and **React + Vite** on the frontend.

---

## Prerequisites

Before proceeding with the installation, make sure the following tools are installed on your system:

- **Python 3.10+** (with `pip` and the `venv` module)
- **Node.js 20.19+** or **22.12+** (including `npm`; required by Vite 8)
- **PostgreSQL 14+** (running locally with a dedicated database created, e.g., `leavemanager`)

---

## Installation and Setup

The project is split into two independent directories: `Server/` (backend API) and `Client/` (frontend SPA). Both components must be started in separate terminals.

### 1. Backend (Flask + PostgreSQL)

Navigate to the backend directory:

```bash
cd Server
```

#### Create and activate the virtual environment

**Linux / macOS:**

```bash
python3 -m venv venv
source venv/bin/activate
```

**Windows (CMD):**

```cmd
python -m venv venv
venv\Scripts\activate
```

**Windows (PowerShell):**

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

#### Install Python dependencies

With the virtual environment active:

```bash
pip install -r requirements.txt
```

#### Configure environment variables

Copy the example file `.env.example` to `.env`:

**Linux / macOS:**

```bash
cp .env.example .env
```

**Windows (CMD / PowerShell):**

```cmd
copy .env.example .env
```

Open `Server/.env` and fill in the two required variables:

1. `DATABASE_URL`: PostgreSQL connection string for your database (e.g., `postgresql://postgres:your_password@localhost:5432/your_database`).
2. `SECRET_KEY`: random secret key of **at least 32 characters** (the server refuses to start if missing or too short). You can generate a valid key directly from the terminal:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

All other variables (SMTP email and Google Calendar) are preconfigured with defaults that allow the application to start immediately without external services.

#### Initialize the database and seed the initial admin account

Apply the database schema migrations to PostgreSQL:

```bash
flask --app main db upgrade
```

Seed the database with the first **Manager (`responsabile`)** account (the script is idempotent):

```bash
python seed.py
```

**Default test credentials created by `seed.py`:**

| Field | Value |
| :--- | :--- |
| Email | `admin@leavemanager.local` |
| Password | `Password123!` |
| Role | `responsabile` |

#### Start the backend server

```bash
python main.py
```

The backend will listen on `http://localhost:8080`.

---

### 2. Frontend (React + Vite)

In a second terminal, navigate to the frontend directory from the project root:

```bash
cd Client
```

Install all JavaScript dependencies (including React, Vite, and `@event-calendar/core`):

```bash
npm install
```

Start the Vite development server:

```bash
npm run dev
```

The application will be available in your browser at `http://localhost:5173`.

> **Note:** the client targets the backend at `http://localhost:8080` by default. If the server runs on a different host or port, override it by setting `VITE_API_BASE_URL` in a `Client/.env` file.

---

## Optional External Services

The application works without configuring any of the services below. If you wish to test them locally, update `Server/.env` and restart the backend.

### Local Email Notifications with Mailpit

Email delivery is disabled by default (`MAIL_ENABLED=false`). To test notifications locally without a real SMTP server, you can use **Mailpit**:

1. Start Mailpit locally (listening by default on SMTP port `1025` and web UI port `8025`).
2. Update `Server/.env`:
   ```env
   MAIL_ENABLED=true
   MAIL_SERVER=localhost
   MAIL_PORT=1025
   ```
3. Inspect emails sent by the application at `http://localhost:8025`.

### Google Calendar Integration (OAuth 2.0)

To enable read-only Google Calendar synchronization:

1. Create an OAuth 2.0 client (*Web application*) in **Google Cloud Console**, enable the **Google Calendar API**, and register the following authorized redirect URI:
   ```text
   http://localhost:8080/api/google/callback
   ```
2. Generate a Fernet key to encrypt Google refresh tokens at rest in the database:
   ```bash
   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```
3. Fill in `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `FERNET_KEY` in `Server/.env` (keep `OAUTHLIB_INSECURE_TRANSPORT=1` for local development on `localhost` only).
