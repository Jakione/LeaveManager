# LeaveManager

Applicazione web per pianificare, condividere e consultare ferie, permessi orari e assenze per malattia di un team aziendale in un unico spazio coordinato tra dipendenti e responsabili.

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=121214) ![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white) ![Python](https://img.shields.io/badge/Python-3.10%2B-3776AB?logo=python&logoColor=white) ![Flask](https://img.shields.io/badge/Flask-3-000000?logo=flask&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-14%2B-4169E1?logo=postgresql&logoColor=white)

## Indice

1. [Obiettivo e Problema Risolto](#obiettivo-e-problema-risolto)
2. [Funzionalità Principali e Interfaccia](#funzionalità-principali-e-interfaccia)
3. [Architettura e Scelte Tecnologiche](#architettura-e-scelte-tecnologiche)
4. [Approfondimenti Autonomi e Moduli Avanzati](#approfondimenti-autonomi-e-moduli-avanzati)
5. [Struttura del Progetto](#struttura-del-progetto)
6. [Installazione e Avvio](#installazione-e-avvio)
7. [Presentazione del Progetto](#presentazione-del-progetto)
8. [Dichiarazione sull'Uso di Strumenti di AI](#dichiarazione-sulluso-di-strumenti-di-ai)


## Obiettivo e Problema Risolto

Nei team piccoli e medi la gestione delle assenze lavorative (ferie, permessi a ore, malattie) finisce spesso frammentata tra fogli di calcolo non aggiornati, email sparse e calendari personali non sincronizzati. Questo porta a tre problemi operativi concreti: scarsa visibilità sulle assenze sovrapposte dei colleghi, assenza di uno storico chiaro delle richieste approvate o rifiutate e ritardi quando una richiesta resta bloccata in attesa di risposta.

**LeaveManager** affronta questi requisiti con un'unica web app autenticata che fornisce:

- un **calendario condiviso** con viste mensile e giornaliera oraria, filtrabile per collega;
- un modello di **controllo degli accessi basato sui ruoli** (`responsabile` e `dipendente`);
- un **sistema di richieste opzionale** (attivabile o disattivabile a runtime dai responsabili) affiancato da un meccanismo configurabile di **silenzio-assenso**;
- notifiche email automatiche e sovrapposizione in sola lettura del proprio **Google Calendar** personale.


## Funzionalità Principali e Interfaccia

### Ruoli e Permessi

- **Responsabile**: può creare, modificare ed eliminare gli eventi di tutti gli utenti, registrare nuovi account (assegnando una password temporanea), modificare ruoli e colori identificativi e approvare o rifiutare le richieste in attesa. Accede inoltre alle impostazioni globali per attivare/disattivare il sistema di richieste e configurare il silenzio-assenso.
- **Dipendente**: quando il sistema di richieste è attivo, invia richieste di creazione, modifica o eliminazione dei propri eventi (modificabili o annullabili finché restano in stato `pending`). Quando il sistema di richieste è disattivato, gestisce direttamente i propri eventi sul calendario in autonomia.

### Viste e Interfaccia Multi-Vista

Il frontend è una Single-Page Application multi-vista con navigazione centralizzata e guardie di accesso per ruolo e stato del sistema (`Client/src/pages/pages.js`):

- **Login (`LoginPage`)**: autenticazione con email e password e gestione della sessione. Al primo accesso con password temporanea, l'interfaccia viene bloccata dal modale **`ForcePasswordChangeModal`** finché l'utente non imposta una password personale.
- **Dashboard (`LeaveManagerDashboard`)**: vista principale composta da calendario interattivo (`CalendarCard` con switch tra vista mensile e giornaliera oraria, selezione intervalli, drag & drop e ridimensionamento), elenco degli eventi nei successivi 7 giorni (`UpcomingEventsCard`), legenda con filtri istantanei per collega e per Google Calendar (`LegendCard`) e modale di gestione **`EventModal`**.
- **Richieste (`RequestsPage`)**: bacheca filtrabile per tab (*In attesa*, *Storico*, *Le mie*, *Tutte*) con contatore in tempo reale nell'header, azioni di approvazione/rifiuto per i responsabili e modifica/annullamento per il dipendente richiedente.
- **Impostazioni (`SettingsPage`)**: riepilogo profilo, cambio password (`PasswordSettings`), interruttori per le notifiche email filtrati per ruolo (`NotificationSettings`) e pannello di amministrazione per i responsabili (`ResponsabileSettings`).
- **Registrazione Utenti (`RegisterUserPage`)** e **Colori Utenti (`UserColorsPage`)**: viste dedicate ai responsabili per creare nuovi account e personalizzare i colori sul calendario tramite palette predefinita o color picker esadecimale.

### Operazioni CRUD Complete

L'applicazione implementa operazioni **Create, Read, Update, Delete** persistenti su PostgreSQL attraverso API REST dedicate:

| Entità | Create | Read | Update | Delete |
| :--- | :--- | :--- | :--- | :--- |
| **Eventi (`Event`)** | `POST /api/events` (creazione diretta o deviazione su richiesta) | `GET /api/events` (calendario condiviso e prossimi 7 giorni) | `PUT /api/events/<id>` (modale, drag & drop o resize) | `DELETE /api/events/<id>` (dal modale evento) |
| **Richieste (`Request`)** | `POST /api/requests` (tipologie `create`, `update`, `delete`) | `GET /api/requests` (con filtro opzionale `?status=`) | `PUT/PATCH /api/requests/<id>` (modifica pending) e `PATCH /approve`, `/reject` | `DELETE /api/requests/<id>` (annullamento richiesta pending) |
| **Utenti (`User`)** | `POST /api/register` (riservato ai responsabili) | `GET /api/users`, `GET /api/me`, `GET /api/users/colors` | `PUT/PATCH /api/users/<id>/role`, `/color`, `PATCH /api/users/me/notifications`, `/password` | Gestita a cascata su eventi/richieste a livello di schema DB |
| **Impostazioni (`AppSettings`)** | Inizializzazione automatica singleton (`id=1`) | `GET /api/settings` | `PUT/PATCH /api/settings` (richieste attive e silenzio-assenso) | Non prevista (record singleton di configurazione) |

### Screenshot dell'Interfaccia

| Dashboard e Calendario | Gestione Richieste | Impostazioni |
| :---: | :---: | :---: |
| ![Dashboard](./docs/screenshots/DashboardView.png) | ![Richieste](./docs/screenshots/RequestsView.png) | ![Impostazioni](./docs/screenshots/SettingsView.png) |


## Architettura e Scelte Tecnologiche

L'applicazione adotta un'architettura **client-server disaccoppiata**: frontend e backend sono due progetti indipendenti che comunicano esclusivamente tramite **API REST** in formato JSON.

```mermaid
flowchart LR
    Client["Client Browser (React 19 SPA + EventCalendar)"]
    Routes["Flask Routes (Blueprints REST /api/*)"]
    Security["Security & Middleware (CORS, Limiter, Flask-Login)"]
    Services["Service Layer (Business Logic e Transazioni)"]
    Models["SQLAlchemy Models (User, Event, Request, AppSettings)"]
    Scheduler["Flask-APScheduler (Job orari e promemoria)"]
    DB[("PostgreSQL (Dati e Migrazioni Alembic)")]
    GCal["Google Calendar API v3 (OAuth 2.0 + PKCE)"]
    SMTP["Server SMTP / Mailpit (Invio email asincrono)"]

    Client -->|"HTTP/JSON + Cookie HttpOnly"| Security
    Security --> Routes
    Routes --> Services
    Services --> Models
    Models --> DB
    Scheduler --> Services
    Services -->|"Read-only + Token cifrato Fernet"| GCal
    Services -->|"Flask-Mailman (async)"| SMTP
```

### Stack Tecnologico

| Livello | Tecnologie e Librerie | Ruolo nel Progetto |
| :--- | :--- | :--- |
| **Frontend** | React 19, Vite 8, `@event-calendar/core`, `date-fns`, CSS nativo | SPA multi-vista, calendario mensile/orario con drag & drop, gestione date localizzate in italiano, tema scuro con CSS custom properties |
| **Backend** | Python 3.10+, Flask 3, `Flask-Login`, `Flask-CORS`, `Flask-Limiter`, `Flask-Mailman`, `Flask-APScheduler` | API REST JSON, autenticazione a sessione, protezione CORS/CSRF/rate-limit, email multipart e job pianificati |
| **Database** | PostgreSQL 14+, SQLAlchemy 2 (`Flask-SQLAlchemy`), Alembic (`Flask-Migrate`), `psycopg2-binary` | Persistenza relazionale, transazioni ACID, lock di riga e migrazioni incrementali dello schema |
| **Integrazioni & Sicurezza** | `google-auth-oauthlib`, `google-api-python-client`, `cryptography` (Fernet), `werkzeug.security`, `python-dotenv` | OAuth 2.0 con PKCE per Google Calendar, cifratura a riposo dei refresh token, hashing password |
| **Tooling** | npm, `venv` | Gestione dipendenze, linting statico JS/JSX e isolamento ambiente Python |

### Motivazione delle Scelte e Trade-off

#### Frontend: Single-Page Application in React
L'interfaccia utente è realizzata in **React** secondo il paradigma **Single-Page Application (SPA)**. Questa scelta garantisce un'interazione fluida e immediata nelle operazioni tipiche di un calendario condiviso (passaggio tra vista mensile e giornaliera, filtraggio dei colleghi in tempo reale, apertura di modali e spostamento degli eventi tramite drag & drop) evitando ricaricamenti completi della pagina ad ogni azione. Gli svantaggi tipici di una SPA — un caricamento iniziale leggermente più corposo dovuto al bundle JavaScript e una minore predisposizione nativa all'indicizzazione SEO — risultano qui trascurabili, trattandosi di un applicativo gestionale privato accessibile solo dopo l'autenticazione.

#### Disaccoppiamento e Build Tooling: Node.js + Vite
L'impiego di **Node.js** e **Vite** consente di mantenere lo sviluppo del frontend (`Client/`) completamente indipendente da quello del backend (`Server/`), con un dev-server dedicato durante lo sviluppo e una pipeline di build autonoma. In ottica di distribuzione, questa separazione offre massima flessibilità: Vite compila la SPA in un insieme di file puramente statici (`HTML`, `CSS`, `JS`), rendendo possibile ospitare il client su un web server statico distinto dal server che espone le API.

#### Backend: Flask con Architettura a Strati e Application Factory
Per il server API è stato scelto **Flask**: dovendo esporre unicamente endpoint JSON e non pagine renderizzate lato server, un micro-framework leggero e modulare è stato preferito a soluzioni monolitiche più pesanti, permettendo di integrare solo le estensioni effettivamente necessarie. Internamente il backend utilizza il pattern **Application Factory** (`create_app` in `Server/main.py` + estensioni disaccoppiate in `Server/extensions.py`) ed è organizzato in quattro livelli:
- **Routes**: Flask Blueprint sottili dedicati alla gestione di richieste/risposte HTTP e rate limiting.
- **Services**: logica di dominio, regole autorizzative e coordinamento delle transazioni.
- **Models**: definizione delle entità ORM e serializzazione verso DTO JSON.
- **Utils**: validazione degli input, politiche di sicurezza HTTP e gestione centralizzata delle eccezioni (`ServiceError`).

#### Persistenza Dati: PostgreSQL + SQLAlchemy + Alembic
La persistenza è affidata a **PostgreSQL**, scelto per la natura fortemente relazionale del dominio (utenti, eventi e richieste), il supporto ai vincoli di integrità referenziale e l'affidabilità nella gestione di transazioni concorrenti. Il database è interfacciato tramite l'ORM **SQLAlchemy**, che astrae le query in oggetti Python e disaccoppia la logica applicativa dal motore SQL sottostante, rendendo agevole un eventuale cambio di DBMS. Le modifiche allo schema sono infine gestite con **Flask-Migrate (Alembic)**, che mantiene lo storico versionato delle migrazioni permettendo di evolvere la struttura delle tabelle in modo controllato ed eseguire un rollback rapido a una versione precedente in caso di problemi.

#### Autenticazione e Sicurezza: Sessioni su Cookie `HttpOnly`
Per la gestione dell'autenticazione si è scelto un modello basato su **sessioni lato server con cookie `HttpOnly` e `SameSite`** (`Flask-Login`), preferendolo all'uso di token JWT salvati in `localStorage`. Un cookie `HttpOnly` non è leggibile tramite JavaScript nel browser, proteggendo le credenziali di sessione da eventuali attacchi XSS; inoltre, l'abbinamento con un contatore `session_version` salvato sul database permette di invalidare istantaneamente tutte le sessioni attive di un utente al cambio della password o alla modifica del ruolo, operazione complessa con JWT puramente stateless. Come contropartita, l'uso dei cookie richiede difese esplicite contro attacchi **CSRF**, implementate tramite policy CORS restrittiva sull'origine autorizzata, verifica degli header `Origin`/`Referer` e richiesta di un segnale AJAX esplicito (`Content-Type: application/json` o header `X-Requested-With`) su tutte le operazioni di scrittura.


## Approfondimenti Autonomi e Moduli Avanzati

Oltre alle funzionalità CRUD di base, il progetto integra autonomamente diversi moduli tecnici progettati per gestire integrazioni esterne, concorrenza e sicurezza:

- **Integrazione Google Calendar con OAuth 2.0, PKCE e Cifratura Fernet** (`Server/routes/google.py`, `Server/services/google_calendar.py`, `Client/src/components/calendar/CalendarCard.jsx`): il collegamento dell'account avviene lato server tramite flusso OAuth 2.0 con `code_verifier` PKCE e parametro `state` verificato in tempo costante (`secrets.compare_digest`). Il `refresh_token` ottenuto da Google viene cifrato a riposo su PostgreSQL usando `cryptography.fernet.Fernet` prima del salvataggio e decifrato solo al momento della chiamata alle API Google Calendar v3 in sola lettura. Sul client, gli eventi Google vengono caricati come seconda `eventSource` del calendario con caching della `Promise` sull'intervallo visibile e revoca/pulizia automatica in caso di token revocato.
- **Silenzio-Assenso, Lock Transazionali e Mitigazione TOCTOU** (`Server/services/request_service.py`, `Server/services/scheduler_jobs.py`, `Server/services/user_service.py`): l'auto-approvazione delle richieste scadute combina un job periodico orario (`Flask-APScheduler`) con valutazione *on-read* alla consultazione di eventi e richieste, usando `SELECT ... FOR UPDATE SKIP LOCKED` per evitare doppie elaborazioni concorrenti. Quando un dipendente modifica una propria richiesta in attesa, il server sostituisce atomicamente il record con un nuovo ID e azzera il timer del silenzio-assenso, prevenendo *race condition* TOCTOU nel caso un responsabile stia approvando contemporaneamente la versione precedente. Un lock deterministico ordinato per `User.id` impedisce inoltre di rimuovere l'ultimo responsabile rimasto nel sistema.
- **Notifiche Email Asincrone Multipart e Promemoria Schedulati** (`Server/services/email_service.py`, `Server/templates/emails/`): il sistema genera email sia in formato `text/plain` sia HTML tramite template Jinja2 con layout condiviso (`base_email.html`) e delega la trasmissione SMTP (`Flask-Mailman`) a un `threading.Thread` daemon con propagazione dell'`app_context`, evitando di rallentare le risposte HTTP. Un job cron giornaliero alle 08:00 invia automaticamente i promemoria 7 e 3 giorni prima dell'inizio di ciascun evento approvato.
- **Hardening Applicativo e Gestione Password Temporanee** (`Server/utils/security.py`, `Server/services/auth_service.py`, `Server/extensions.py`): l'app applica doppio rate limiting sul login (per IP e per email normalizzata), verifica con hash fittizio (`_DUMMY_PASSWORD_HASH`) per mitigare *timing attack* ed enumerazione utenti, blocco simultaneo server/client per il cambio password al primo accesso (`403 PASSWORD_CHANGE_REQUIRED` + shell HTML `inert`) e header di sicurezza su ogni risposta (`Content-Security-Policy`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Cache-Control: no-store` sulle API).


## Struttura del Progetto

```text
LeaveManager/
├── README.md                           # Documentazione principale del progetto
├── .gitignore                          # Regole di esclusione Git (venv, node_modules, .env, cache)
├── docs/                               # Materiale di documentazione del progetto (screenshot e presentazione)
├── Client/                             # Frontend SPA (React 19 + Vite 8)
│   ├── index.html                      # Entry HTML della SPA
│   ├── package.json                    # Dipendenze JavaScript e script (dev, build, lint)
│   ├── vite.config.js                  # Configurazione bundler e dev-server Vite
│   ├── public/                         # Asset statici pubblici (favicon.svg)
│   └── src/
│       ├── App.jsx                     # Bootstrap sessione, guardia cambio password e routing SPA
│       ├── index.css                   # Token colore, layout comuni, controlli form e switch condivisi
│       ├── components/
│       │   ├── auth/                   # Modale cambio password
│       │   ├── calendar/               # CalendarCard, EventModal, EventTypeSelector, LegendCard, UpcomingEventsCard
│       │   ├── layout/                 # Header, AccountMenu (con collegamento Google) e Footer
│       │   ├── settings/               # NotificationSettings, PasswordSettings, ResponsabileSettings, UserColorRow
│       │   └── ui/                     # Banner.css, ErrorBanner, WarningBanner e card Request
│       ├── pages/                      # Viste applicative (Login, Dashboard, Requests, Settings, RegisterUser, UserColors)
│       ├── services/api.js             # Client HTTP centralizzato su Fetch API con cookie e header CSRF
│       └── utils/calendarUtils.js      # Helper date/orari, mapping verso @event-calendar/core e tooltip
└── Server/                             # Backend API REST (Python + Flask + PostgreSQL)
    ├── main.py                         # Entry point e Application Factory create_app()
    ├── config.py                       # Caricamento .env e configurazione applicativa
    ├── extensions.py                   # Istanziazione disaccoppiata delle estensioni Flask
    ├── models.py                       # Modelli ORM SQLAlchemy (User, Event, Request, AppSettings)
    ├── seed.py                         # Script idempotente per creare il primo Responsabile di test
    ├── requirements.txt                # Dipendenze Python del backend
    ├── .env.example                    # Template delle variabili d'ambiente pronto da copiare in .env
    ├── migrations/                     # Migrazioni versionate dello schema PostgreSQL (Alembic)
    ├── routes/                         # Blueprint REST (/api/login, /users, /events, /requests, /settings, /google)
    ├── services/                       # Logica di business, email asincrone, Google Calendar e scheduler jobs
    ├── templates/emails/               # Template HTML Jinja2 per le notifiche email
    └── utils/                          # Sicurezza HTTP/CSRF, validatori, decoratori RBAC, colori ed errori custom
```


## Installazione e Avvio

### Prerequisiti

Prima di procedere con l'installazione, assicurarsi di avere installato sul sistema:

- **Python 3.10+** (con `pip` e il modulo `venv`)
- **Node.js 20.19+** o **22.12+** (con `npm` incluso; richiesto da Vite 8)
- **PostgreSQL 14+** (attivo in locale con un database dedicato già creato, ad esempio `leavemanager`)

### Variabili d'Ambiente (`Server/.env.example`)

| Variabile | Obbligatoria | Default / Esempio | Descrizione |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | Sì | `postgresql://postgres:password@localhost:5432/leavemanager` | Stringa di connessione al database PostgreSQL |
| `SECRET_KEY` | Sì | *(vuoto — minimo 32 caratteri)* | Chiave segreta per firmare le sessioni Flask |
| `MAIL_ENABLED` | No | `false` | Abilita o disabilita l'invio delle notifiche email |
| `MAIL_SERVER` / `MAIL_PORT` | No | `localhost` / `1025` | Host e porta del server SMTP (preimpostati per Mailpit) |
| `MAIL_USE_TLS` / `MAIL_USE_SSL` | No | `false` / `false` | Cifratura connessione SMTP |
| `MAIL_USERNAME` / `MAIL_PASSWORD` | No | *(vuoto)* | Credenziali SMTP (non necessarie con Mailpit locale) |
| `MAIL_DEFAULT_SENDER` | No | `LeaveManager <noreply@leavemanager.local>` | Mittente predefinito delle email |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` | No | *(vuoto)* | Credenziali OAuth 2.0 da Google Cloud Console |
| `OAUTHLIB_INSECURE_TRANSPORT` | No | `1` | Consente callback OAuth su HTTP solo su `localhost` |
| `FERNET_KEY` | No | *(vuoto)* | Chiave base64 url-safe da 32 byte per cifrare i refresh token Google |

### 0. Clonazione del Repository

```bash
git clone https://github.com/Jakione/LeaveMenager.git
cd LeaveMenager
```

Il progetto è suddiviso in due cartelle indipendenti: `Server/` (backend API) e `Client/` (frontend SPA). Le due componenti devono essere avviate in due terminali separati.

### 1. Backend (Flask + PostgreSQL)

Spostarsi nella directory del backend:

```bash
cd Server
```

#### Creazione e attivazione del virtual environment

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

#### Installazione delle dipendenze Python

Con il virtual environment attivo:

```bash
pip install -r requirements.txt
```

#### Configurazione delle variabili d'ambiente

Duplicare il file di esempio `.env.example` in `.env`:

**Linux / macOS:**

```bash
cp .env.example .env
```

**Windows (CMD / PowerShell):**

```cmd
copy .env.example .env
```

Aprire `Server/.env` e compilare le due variabili obbligatorie:

1. `DATABASE_URL`: stringa di connessione al database PostgreSQL (es. `postgresql://postgres:tua_password@localhost:5432/tuo_database`).
2. `SECRET_KEY`: chiave segreta casuale di **almeno 32 caratteri** (il server rifiuta l'avvio se assente o troppo corta). È possibile generarne una valida direttamente da terminale:

```bash
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

Tutte le altre variabili (email SMTP e Google Calendar) sono già preimpostate con valori predefiniti che consentono l'avvio immediato senza servizi esterni.

#### Inizializzazione del database e creazione del primo account amministratore

Applicare le migrazioni dello schema sul database PostgreSQL:

```bash
flask --app main db upgrade
```

Popolare il database con il primo account **Responsabile (`responsabile`)** (lo script è idempotente):

```bash
python seed.py
```

**Credenziali di test predefinite create da `seed.py`:**

| Campo | Valore |
| :--- | :--- |
| Email | `admin@leavemanager.local` |
| Password | `Password123!` |
| Ruolo | `responsabile` |

#### Avvio del server backend

```bash
python main.py
```

Il backend sarà in ascolto su `http://localhost:8080`.

### 2. Frontend (React + Vite)

In un secondo terminale, spostarsi nella directory del frontend dalla root del progetto:

```bash
cd Client
```

Installare tutte le dipendenze JavaScript (inclusi React, Vite e `@event-calendar/core`):

```bash
npm install
```

Avviare il server di sviluppo Vite:

```bash
npm run dev
```

L'applicazione sarà accessibile dal browser all'indirizzo `http://localhost:5173`.

> **Nota:** il client punta di default al backend su `http://localhost:8080`. Se il server è esposto su un host o una porta differenti, è possibile sovrascriverlo impostando `VITE_API_BASE_URL` in un file `Client/.env`.

### Servizi Esterni Opzionali

L'applicazione funziona integralmente anche senza configurare i servizi seguenti. Se si desidera testarli in locale, aggiornare `Server/.env` e riavviare il backend.

#### Notifiche Email in locale con Mailpit

L'invio di email è disabilitato di default (`MAIL_ENABLED=false`). Per testare le notifiche in locale senza un server SMTP reale è possibile usare **Mailpit**:

1. Avviare Mailpit in locale (in ascolto di default sulla porta SMTP `1025` e interfaccia web `8025`).
2. Aggiornare `Server/.env`:
   ```env
   MAIL_ENABLED=true
   MAIL_SERVER=localhost
   MAIL_PORT=1025
   ```
3. Consultare le email inviate dall'applicazione all'indirizzo `http://localhost:8025`.

#### Integrazione Google Calendar (OAuth 2.0)

Per abilitare la sincronizzazione in sola lettura con Google Calendar:

1. Creare un client OAuth 2.0 (*Applicazione web*) su **Google Cloud Console**, abilitare la **Google Calendar API** e registrare il seguente URI di reindirizzamento autorizzato:
   ```text
   http://localhost:8080/api/google/callback
   ```
2. Generare una chiave Fernet per cifrare i refresh token di Google salvati nel database:
   ```bash
   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   ```
3. Compilare `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` e `FERNET_KEY` in `Server/.env` (mantenere `OAUTHLIB_INSECURE_TRANSPORT=1` esclusivamente per lo sviluppo locale su `localhost`).


## Presentazione del Progetto

<!-- [DA AGGIORNARE CON IL PERCORSO REALE] -->
[Scarica la presentazione (PDF)](./docs/presentazione.pdf) — `[DA AGGIORNARE CON IL PERCORSO REALE]`


## Dichiarazione sull'Uso di Strumenti di AI

Si dichiara che per la realizzazione del presente progetto software ci si è avvalsi dell'ausilio dei seguenti strumenti di Intelligenza Artificiale Generativa:

- **Google Antigravity**: utilizzato per il supporto alla scrittura del codice e la generazione di parte di esso.
- **Google Gemini**: utilizzato come supporto per la comprensione dei nuovi concetti appresi durante la creazione del progetto e come strumento informativo per valutare le tecnologie adottate e i relativi trade-off.

L'architettura del software, la logica di business e tutte le idee alla base di questo progetto rimangono interamente frutto dell'elaborazione originale dell'autore.

L'autore dichiara di aver effettuato personalmente la verifica funzionale e di sicurezza del codice generato, assumendosi la piena e personale responsabilità del progetto presentato.
