import { useState } from "react";
import ErrorBanner from "../components/ui/ErrorBanner.jsx";
import { registerUser } from "../services/api.js";
import "./RegisterUserPage.css";

export default function RegisterUserPage({ onNavigate }) {
    const [name, setName] = useState("");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [role, setRole] = useState("dipendente");
    const [error, setError] = useState("");
    const [createdUser, setCreatedUser] = useState(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const clearFeedback = () => {
        if (error) setError("");
        if (createdUser) setCreatedUser(null);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (isSubmitting) return;

        const trimmedName = name.trim();
        const trimmedEmail = email.trim();

        if (!trimmedName) {
            setError("Inserisci il nome dell'utente.");
            return;
        }

        if (!trimmedEmail) {
            setError("Inserisci l'indirizzo email dell'utente.");
            return;
        }

        if (!password) {
            setError("Inserisci una password temporanea per il nuovo utente.");
            return;
        }

        if (password.length < 8) {
            setError("La password temporanea deve contenere almeno 8 caratteri.");
            return;
        }

        if (password !== confirmPassword) {
            setError("Le password non coincidono.");
            return;
        }

        setError("");
        setCreatedUser(null);
        setIsSubmitting(true);

        try {
            const newUser = await registerUser({
                name: trimmedName,
                email: trimmedEmail,
                password,
                role,
            });
            setCreatedUser(newUser);
            setName("");
            setEmail("");
            setPassword("");
            setConfirmPassword("");
            setRole("dipendente");
        } catch (err) {
            console.error("Error registering user:", err);
            setError(
                err?.status
                    ? err.message
                    : "Impossibile contattare il server. Riprova."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="register-user-page">
            <section className="wrap register-user-card">
                <div className="register-user-header">
                    <span className="badge">Gestione utenti</span>
                    <h1>Registra nuovo utente</h1>
                    <p>
                        Compila il modulo per creare un nuovo account. La
                        password impostata qui sarà temporanea: al primo accesso
                        l&apos;utente dovrà obbligatoriamente sceglierne una
                        personale.
                    </p>
                </div>

                {createdUser && (
                    <div className="register-success-banner" role="status">
                        <div className="register-success-content">
                            <span
                                className="register-success-dot"
                                style={{
                                    backgroundColor:
                                        createdUser.color || "var(--accent)",
                                }}
                                aria-hidden="true"
                            />
                            <span>
                                Utente <strong>{createdUser.name}</strong> (
                                {createdUser.email}) registrato con ruolo{" "}
                                <strong>
                                    {createdUser.role === "responsabile"
                                        ? "Responsabile"
                                        : "Dipendente"}
                                </strong>
                                .
                            </span>
                        </div>
                        <button
                            type="button"
                            className="register-success-dismiss"
                            onClick={() => setCreatedUser(null)}
                        >
                            Chiudi
                        </button>
                    </div>
                )}

                <form className="register-user-form" onSubmit={handleSubmit}>
                    <div className="form-field">
                        <label htmlFor="register-name">Nome completo</label>
                        <input
                            id="register-name"
                            type="text"
                            name="name"
                            value={name}
                            onChange={(e) => {
                                setName(e.target.value);
                                clearFeedback();
                            }}
                            placeholder="Es. Mario Rossi"
                            maxLength={100}
                            autoComplete="off"
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="register-email">Email</label>
                        <input
                            id="register-email"
                            type="email"
                            name="email"
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value);
                                clearFeedback();
                            }}
                            placeholder="nome.cognome@esempio.it"
                            maxLength={120}
                            autoComplete="off"
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="register-password-grid">
                        <div className="form-field">
                            <label htmlFor="register-password">
                                Password temporanea
                            </label>
                            <input
                                id="register-password"
                                type="password"
                                name="password"
                                value={password}
                                onChange={(e) => {
                                    setPassword(e.target.value);
                                    clearFeedback();
                                }}
                                placeholder="Minimo 8 caratteri"
                                minLength={8}
                                maxLength={128}
                                autoComplete="new-password"
                                required
                                disabled={isSubmitting}
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="register-confirm-password">
                                Conferma password
                            </label>
                            <input
                                id="register-confirm-password"
                                type="password"
                                name="confirmPassword"
                                value={confirmPassword}
                                onChange={(e) => {
                                    setConfirmPassword(e.target.value);
                                    clearFeedback();
                                }}
                                placeholder="Ripeti password"
                                minLength={8}
                                maxLength={128}
                                autoComplete="new-password"
                                required
                                disabled={isSubmitting}
                            />
                        </div>
                    </div>

                    <div className="form-field">
                        <label htmlFor="register-role">Ruolo</label>
                        <select
                            id="register-role"
                            name="role"
                            className="register-role-select"
                            value={role}
                            onChange={(e) => {
                                setRole(e.target.value);
                                clearFeedback();
                            }}
                            disabled={isSubmitting}
                        >
                            <option value="dipendente">Dipendente</option>
                            <option value="responsabile">Responsabile</option>
                        </select>
                    </div>

                    <ErrorBanner
                        message={error}
                        onDismiss={() => setError("")}
                    />

                    <div className="register-user-actions">
                        <button
                            type="button"
                            className="b"
                            onClick={() => onNavigate?.("settings")}
                            disabled={isSubmitting}
                        >
                            Torna alle Impostazioni
                        </button>

                        <button
                            type="submit"
                            className="b primary"
                            disabled={isSubmitting}
                        >
                            {isSubmitting
                                ? "Registrazione in corso..."
                                : "Registra utente"}
                        </button>
                    </div>
                </form>
            </section>
        </main>
    );
}
