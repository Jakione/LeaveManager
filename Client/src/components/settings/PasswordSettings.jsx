import { useEffect, useRef, useState } from "react";
import { changePassword } from "../../services/api.js";
import ErrorBanner from "../ui/ErrorBanner.jsx";
import "./PasswordSettings.css";

const MIN_PASSWORD_LENGTH = 8;
const MAX_PASSWORD_LENGTH = 128;

export default function PasswordSettings({ onCurrentUserChange }) {
    const [currentPassword, setCurrentPassword] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [errorMessage, setErrorMessage] = useState("");
    const [isSaving, setIsSaving] = useState(false);
    const [savedFeedback, setSavedFeedback] = useState(false);
    const feedbackTimerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (feedbackTimerRef.current) {
                clearTimeout(feedbackTimerRef.current);
            }
        };
    }, []);

    const clearFeedback = () => {
        if (errorMessage) setErrorMessage("");
        if (savedFeedback) setSavedFeedback(false);
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (isSaving) return;

        if (!currentPassword) {
            setErrorMessage("Inserisci la tua password attuale.");
            return;
        }
        if (!newPassword || newPassword.trim().length === 0) {
            setErrorMessage("Inserisci una nuova password.");
            return;
        }
        if (newPassword.length < MIN_PASSWORD_LENGTH) {
            setErrorMessage(
                `La nuova password deve contenere almeno ${MIN_PASSWORD_LENGTH} caratteri.`
            );
            return;
        }
        if (newPassword.length > MAX_PASSWORD_LENGTH) {
            setErrorMessage(
                `La nuova password non può superare i ${MAX_PASSWORD_LENGTH} caratteri.`
            );
            return;
        }
        if (newPassword !== confirmPassword) {
            setErrorMessage("Le nuove password non coincidono.");
            return;
        }
        if (newPassword === currentPassword) {
            setErrorMessage(
                "La nuova password deve essere diversa da quella attuale."
            );
            return;
        }

        setErrorMessage("");
        setSavedFeedback(false);
        setIsSaving(true);

        try {
            const updatedUser = await changePassword({
                currentPassword,
                newPassword,
                confirmPassword,
            });
            if (updatedUser) {
                onCurrentUserChange?.(updatedUser);
            }
            setCurrentPassword("");
            setNewPassword("");
            setConfirmPassword("");

            if (feedbackTimerRef.current) {
                clearTimeout(feedbackTimerRef.current);
            }
            setSavedFeedback(true);
            feedbackTimerRef.current = setTimeout(() => {
                setSavedFeedback(false);
            }, 3500);
        } catch (error) {
            setErrorMessage(
                error?.message || "Impossibile aggiornare la password."
            );
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="settings-section">
            <div className="settings-section-header">
                <div>
                    <h2>Cambia password</h2>
                    <p className="settings-section-desc">
                        Aggiorna la password del tuo account. Le eventuali
                        sessioni aperte su altri dispositivi verranno
                        disconnesse.
                    </p>
                </div>

                {(isSaving || savedFeedback) && (
                    <span
                        className={`settings-status-badge ${
                            isSaving ? "is-inactive" : "is-active"
                        }`}
                        aria-live="polite"
                    >
                        {isSaving ? "Salvataggio..." : "Password aggiornata"}
                    </span>
                )}
            </div>

            <form className="settings-password-form" onSubmit={handleSubmit}>
                <div className="form-field">
                    <label htmlFor="settings-current-password">
                        Password attuale
                    </label>
                    <input
                        id="settings-current-password"
                        type="password"
                        name="currentPassword"
                        value={currentPassword}
                        onChange={(e) => {
                            setCurrentPassword(e.target.value);
                            clearFeedback();
                        }}
                        placeholder="Inserisci la password attuale"
                        autoComplete="current-password"
                        required
                        disabled={isSaving}
                    />
                </div>

                <div className="settings-password-grid">
                    <div className="form-field">
                        <label htmlFor="settings-new-password">
                            Nuova password
                        </label>
                        <input
                            id="settings-new-password"
                            type="password"
                            name="newPassword"
                            value={newPassword}
                            onChange={(e) => {
                                setNewPassword(e.target.value);
                                clearFeedback();
                            }}
                            placeholder="Minimo 8 caratteri"
                            minLength={MIN_PASSWORD_LENGTH}
                            maxLength={MAX_PASSWORD_LENGTH}
                            autoComplete="new-password"
                            required
                            disabled={isSaving}
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="settings-confirm-password">
                            Conferma nuova password
                        </label>
                        <input
                            id="settings-confirm-password"
                            type="password"
                            name="confirmPassword"
                            value={confirmPassword}
                            onChange={(e) => {
                                setConfirmPassword(e.target.value);
                                clearFeedback();
                            }}
                            placeholder="Ripeti la nuova password"
                            minLength={MIN_PASSWORD_LENGTH}
                            maxLength={MAX_PASSWORD_LENGTH}
                            autoComplete="new-password"
                            required
                            disabled={isSaving}
                        />
                    </div>
                </div>

                <ErrorBanner
                    message={errorMessage}
                    onDismiss={() => setErrorMessage("")}
                />

                <div className="settings-password-actions">
                    <button
                        type="submit"
                        className="b primary"
                        disabled={isSaving}
                    >
                        {isSaving
                            ? "Aggiornamento in corso..."
                            : "Aggiorna password"}
                    </button>
                </div>
            </form>
        </div>
    );
}
