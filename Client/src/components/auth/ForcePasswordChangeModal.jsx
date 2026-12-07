import { useState } from "react";
import { changePassword } from "../../services/api.js";
import ErrorBanner from "../ui/ErrorBanner.jsx";
import "./ForcePasswordChangeModal.css";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export default function ForcePasswordChangeModal({
    userName,
    onPasswordChanged,
    onLogout,
}) {
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);

    const isBusy = isSubmitting || isLoggingOut;

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (isBusy) return;

        if (!currentPassword) {
            setError("Inserisci la password temporanea ricevuta dal Responsabile.");
            return;
        }
        if (!newPassword || newPassword.trim().length === 0) {
            setError("Inserisci una nuova password personale.");
            return;
        }
        if (newPassword.length < MIN_PASSWORD_LENGTH) {
            setError(
                `La nuova password deve contenere almeno ${MIN_PASSWORD_LENGTH} caratteri.`
            );
            return;
        }
        if (newPassword.length > MAX_PASSWORD_LENGTH) {
            setError(
                `La nuova password non può superare i ${MAX_PASSWORD_LENGTH} caratteri.`
            );
            return;
        }
        if (newPassword !== confirmPassword) {
            setError("Le nuove password non coincidono.");
            return;
        }
        if (newPassword === currentPassword) {
            setError(
                "La nuova password deve essere diversa da quella temporanea."
            );
            return;
        }

        setError("");
        setIsSubmitting(true);
        try {
            const updatedUser = await changePassword({
                currentPassword,
                newPassword,
                confirmPassword,
            });
            await onPasswordChanged?.(updatedUser);
        } catch (err) {
            setError(
                err?.message ||
                    "Impossibile aggiornare la password. Riprova."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleLogoutClick = async () => {
        if (isBusy || !onLogout) return;
        setIsLoggingOut(true);
        try {
            await onLogout();
        } finally {
            setIsLoggingOut(false);
        }
    };

    return (
        <div className="force-pw-backdrop" role="presentation">
            <div
                className="wrap force-pw-card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="force-pw-title"
                aria-describedby="force-pw-desc"
            >
                <div className="force-pw-header">
                    <span className="badge">Primo accesso</span>
                    <h2 id="force-pw-title">Cambio password obbligatorio</h2>
                </div>

                <p id="force-pw-desc" className="force-pw-notice">
                    Ciao{userName ? <> <strong>{userName}</strong></> : ""}, la
                    password assegnata alla creazione dell&apos;account è valida
                    solo per il primo accesso. Imposta ora una{" "}
                    <strong>nuova password personale</strong> per sbloccare
                    l&apos;applicazione.
                </p>

                <form className="force-pw-form" onSubmit={handleSubmit}>
                    <div className="form-field">
                        <label htmlFor="force-current-password">
                            Password temporanea attuale
                        </label>
                        <input
                            id="force-current-password"
                            type="password"
                            name="currentPassword"
                            value={currentPassword}
                            onChange={(e) => {
                                setCurrentPassword(e.target.value);
                                if (error) setError("");
                            }}
                            placeholder="Inserisci la password temporanea"
                            autoComplete="current-password"
                            autoFocus
                            required
                            disabled={isBusy}
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="force-new-password">
                            Nuova password personale
                        </label>
                        <input
                            id="force-new-password"
                            type="password"
                            name="newPassword"
                            value={newPassword}
                            onChange={(e) => {
                                setNewPassword(e.target.value);
                                if (error) setError("");
                            }}
                            placeholder="Minimo 8 caratteri"
                            minLength={MIN_PASSWORD_LENGTH}
                            maxLength={MAX_PASSWORD_LENGTH}
                            autoComplete="new-password"
                            required
                            disabled={isBusy}
                        />
                        <p className="force-pw-hint">
                            Usa almeno {MIN_PASSWORD_LENGTH} caratteri e scegli
                            una password diversa da quella iniziale.
                        </p>
                    </div>

                    <div className="form-field">
                        <label htmlFor="force-confirm-password">
                            Conferma nuova password
                        </label>
                        <input
                            id="force-confirm-password"
                            type="password"
                            name="confirmPassword"
                            value={confirmPassword}
                            onChange={(e) => {
                                setConfirmPassword(e.target.value);
                                if (error) setError("");
                            }}
                            placeholder="Ripeti la nuova password"
                            minLength={MIN_PASSWORD_LENGTH}
                            maxLength={MAX_PASSWORD_LENGTH}
                            autoComplete="new-password"
                            required
                            disabled={isBusy}
                        />
                    </div>

                    <ErrorBanner
                        message={error}
                        onDismiss={() => setError("")}
                    />

                    <div className="force-pw-actions">
                        <button
                            type="button"
                            className="b"
                            onClick={handleLogoutClick}
                            disabled={isBusy}
                        >
                            {isLoggingOut ? "Uscita..." : "Logout"}
                        </button>

                        <button
                            type="submit"
                            className="b primary"
                            disabled={isBusy}
                        >
                            {isSubmitting
                                ? "Aggiornamento..."
                                : "Salva nuova password"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
