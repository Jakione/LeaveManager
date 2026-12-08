# LeaveManager

**LeaveManager** è un'applicazione web pensata per centralizzare la pianificazione, la condivisione e la consultazione delle assenze lavorative — ferie, permessi e malattie — all'interno di un team aziendale, mettendo a disposizione un unico spazio coordinato per dipendenti e responsabili.


## Funzionalità Principali

### Ruoli
Il sistema prevede due ruoli distinti con privilegi differenti:

- **Responsabile**: può creare, modificare ed eliminare gli eventi di tutti gli utenti (dipendenti e altri responsabili), registrare nuovi account, gestire ruoli e colori identificativi ed esaminare le richieste inoltrate dai dipendenti approvandole o rifiutandole. Ha inoltre accesso alle impostazioni globali dell'applicazione per attivare o disattivare il sistema di richieste e configurare il meccanismo di silenzio-assenso.
- **Dipendente**: quando il sistema di richieste è attivo, inoltra richieste di creazione, modifica o eliminazione dei propri eventi affinché vengano valutate da un responsabile. Se il sistema di richieste viene disattivato, può invece gestire i propri eventi sul calendario in completa autonomia.

### Calendario Condiviso
Dopo l'autenticazione viene mostrata la dashboard principale, che affianca il calendario condiviso (consultabile in vista mensile o giornaliera oraria), il riepilogo degli eventi in arrivo nei successivi 7 giorni e la legenda dei colori assegnati ai colleghi. Dalla legenda è possibile filtrare la visibilità dei singoli utenti sul calendario e, se collegato, mostrare o nascondere in sola lettura anche gli impegni del proprio account Google Calendar.

### Sistema di Richieste
Quando è attivo, i dipendenti non modificano direttamente il calendario ma inviano richieste ai responsabili, i quali possono approvarle o rifiutarle (mentre il richiedente può modificarle o annullarle finché restano in attesa). I responsabili mantengono comunque la possibilità di operare direttamente sugli eventi propri o altrui senza passare dal flusso di approvazione. L'attivazione e la disattivazione del sistema sono riservate ai responsabili.

### Silenzio-Assenso
Questo meccanismo consente ai responsabili di impostare un numero massimo di giorni entro cui esaminare una richiesta in attesa; trascorso tale termine senza una decisione, la richiesta viene approvata automaticamente. La funzione può essere abilitata, configurata nella durata o disattivata in qualsiasi momento dalle impostazioni.

### Notifiche Email
Quando il servizio email è abilitato, il sistema invia notifiche automatiche nei seguenti casi (ciascun utente può scegliere quali ricevere dalle impostazioni del proprio profilo):
- Ai **responsabili**, quando un dipendente invia o aggiorna una richiesta in attesa di revisione.
- Al **dipendente**, quando una propria richiesta viene approvata, rifiutata oppure accettata automaticamente per silenzio-assenso.
- Al **titolare dell'evento**, come promemoria automatico 7 giorni e 3 giorni prima dell'inizio di un proprio evento approvato.

## Tecnologie e Scelte Architetturali

L'applicazione adotta un'architettura **client-server disaccoppiata**, in cui frontend e backend sono sviluppati come due moduli distinti che comunicano esclusivamente tramite **API REST** in formato JSON.

### Frontend: Single-Page Application in React
L'interfaccia utente è realizzata in **React** secondo il paradigma **Single-Page Application (SPA)**. Questa scelta garantisce un'interazione fluida e immediata nelle operazioni tipiche di un calendario condiviso (passaggio tra vista mensile e giornaliera, filtraggio dei colleghi in tempo reale, apertura di modali e spostamento degli eventi tramite drag & drop) evitando ricaricamenti completi della pagina ad ogni azione. Gli svantaggi tipici di una SPA — un caricamento iniziale leggermente più corposo dovuto al bundle JavaScript e una minore predisposizione nativa all'indicizzazione SEO — risultano qui trascurabili, trattandosi di un applicativo gestionale privato accessibile solo dopo l'autenticazione.

### Disaccoppiamento e Build Tooling: Node.js + Vite
L'impiego di **Node.js** e **Vite** consente di mantenere lo sviluppo del frontend (`Client/`) completamente indipendente da quello del backend (`Server/`), con un dev-server dedicato durante lo sviluppo e una pipeline di build autonoma. In ottica di distribuzione, questa separazione offre massima flessibilità: Vite compila la SPA in un insieme di file puramente statici (`HTML`, `CSS`, `JS`), rendendo possibile ospitare il client su un web server statico o una CDN distinta dal server che espone le API.

### Backend: Flask con Architettura a Strati e Application Factory
Per il server API è stato scelto **Flask**: dovendo esporre unicamente endpoint JSON e non pagine renderizzate lato server, un micro-framework leggero e modulare è stato preferito a soluzioni monolitiche più pesanti, permettendo di integrare solo le estensioni effettivamente necessarie (`Flask-SQLAlchemy`, `Flask-Migrate`, `Flask-Login`, `Flask-Limiter`, `Flask-Mailman`, `Flask-APScheduler`).
Internamente il backend utilizza il pattern **Application Factory** (`create_app`) per disaccoppiare l'inizializzazione delle estensioni ed è organizzato secondo un'**architettura a strati**:
- **Routes**: Flask Blueprint sottili dedicati esclusivamente alla gestione delle richieste/risposte HTTP e al rate limiting.
- **Services**: logica di dominio, regole autorizzative e coordinamento delle transazioni.
- **Models**: definizione delle entità ORM e serializzazione dei dati.
- **Utils**: validazione degli input, politiche di sicurezza HTTP e gestione centralizzata delle eccezioni.

### Persistenza Dati: PostgreSQL + SQLAlchemy + Alembic
La persistenza è affidata a **PostgreSQL**, scelto per la natura fortemente relazionale del dominio (utenti, eventi e richieste), il supporto ai vincoli di integrità referenziale e l'affidabilità nella gestione di transazioni concorrenti. Il database è interfacciato tramite l'ORM **SQLAlchemy**, che astrae le query in oggetti Python e disaccoppia la logica applicativa dal motore SQL sottostante, rendendo agevole un eventuale cambio di DBMS. Le modifiche allo schema sono infine gestite con **Flask-Migrate (Alembic)**, che mantiene lo storico versionato delle migrazioni permettendo di evolvere la struttura delle tabelle in modo controllato ed eseguire un rollback rapido a una versione precedente in caso di problemi.

### Autenticazione e Sicurezza: Sessioni su Cookie `HttpOnly`
Per la gestione dell'autenticazione si è scelto un modello basato su **sessioni lato server con cookie `HttpOnly` e `SameSite`** (`Flask-Login`), preferendolo all'uso di token JWT salvati in `localStorage`. Un cookie `HttpOnly` non è leggibile tramite JavaScript nel browser, proteggendo le credenziali di sessione da eventuali attacchi XSS; inoltre, l'abbinamento con un contatore di versione della sessione (`session_version`) salvato sul database permette di invalidare istantaneamente tutte le sessioni attive di un utente al cambio della password o alla modifica del ruolo, operazione complessa con JWT puramente stateless. Come contropartita, l'uso dei cookie richiede difese esplicite contro attacchi **CSRF**, implementate tramite policy CORS restrittiva sull'origine autorizzata, verifica degli header `Origin`/`Referer` e richiesta di un segnale AJAX esplicito (`Content-Type: application/json` o header `X-Requested-With`) su tutte le operazioni di scrittura.

## Prerequisiti

Prima di procedere con l'installazione, assicurarsi di avere installato sul sistema:

- **Python 3.10+** (con `pip` e il modulo `venv`)
- **Node.js 20.19+** o **22.12+** (con `npm` incluso; richiesto da Vite 8)
- **PostgreSQL 14+** (attivo in locale con un database dedicato già creato, ad esempio `leavemanager`)


## Installazione e Avvio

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

## Servizi Esterni Opzionali

L'applicazione funziona integralmente anche senza configurare i servizi seguenti. Se si desidera testarli in locale, aggiornare `Server/.env` e riavviare il backend.

### Notifiche Email in locale con Mailpit

L'invio di email è disabilitato di default (`MAIL_ENABLED=false`). Per testare le notifiche in locale senza un server SMTP reale è possibile usare **Mailpit**:

1. Avviare Mailpit in locale (in ascolto di default sulla porta SMTP `1025` e interfaccia web `8025`).
2. Aggiornare `Server/.env`:
   ```env
   MAIL_ENABLED=true
   MAIL_SERVER=localhost
   MAIL_PORT=1025
   ```
3. Consultare le email inviate dall'applicazione all'indirizzo `http://localhost:8025`.

### Integrazione Google Calendar (OAuth 2.0)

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

## Dichiarazione uso di AI

Si dichiara che per la realizzazione del presente progetto software ci si è avvalsi dell'ausilio dei seguenti strumenti di Intelligenza Artificiale Generativa:

- **Google Antigravity**: utilizzato per il supporto alla scrittura del codice e la generazione di parte di esso.
- **Google Gemini**: utilizzato come supporto per la comprensione dei nuovi concetti appresi durante la creazione del progetto e come strumento informativo per valutare le tecnologie adottate e i relativi trade-off.

L'architettura del software, la logica di business e tutte le idee alla base di questo progetto rimangono interamente frutto dell'elaborazione originale dell'autore.

L'autore dichiara di aver effettuato personalmente la verifica funzionale e di sicurezza del codice generato, assumendosi la piena e personale responsabilità del progetto presentato.
