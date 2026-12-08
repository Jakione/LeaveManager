import { useState } from "react";
import { login } from "../services/api";
import ErrorBanner from "../components/ui/ErrorBanner";
import "./LoginPage.css";

export default function LoginPage({ onLoginSuccess }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    const handleSubmit = async (event) => {
        event.preventDefault();
        setError("");
        setIsSubmitting(true);

        try {
            const user = await login({
                email: email.trim(),
                password,
            });
            onLoginSuccess?.(user);
        } catch (err) {
            console.error("Error during login:", err);
            setError(
                err.status
                    ? err.message
                    : "Impossibile contattare il server. Riprova."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="centered-page">
            <section className="wrap page-card login-card">
                <div className="page-header">
                    <span className="badge">LeaveManager</span>
                    <h1>Accedi</h1>
                    <p>Inserisci le tue credenziali per accedere al calendario.</p>
                </div>

                <form className="login-form" onSubmit={handleSubmit}>
                    <div className="form-field">
                        <label htmlFor="login-email">Email</label>
                        <input
                            id="login-email"
                            type="email"
                            name="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="nome@esempio.it"
                            autoComplete="email"
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    <div className="form-field">
                        <label htmlFor="login-password">Password</label>
                        <input
                            id="login-password"
                            type="password"
                            name="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Inserisci la tua password"
                            autoComplete="current-password"
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    <ErrorBanner message={error} />

                    <button
                        type="submit"
                        className="b primary login-submit"
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? "Accesso in corso..." : "Accedi"}
                    </button>
                </form>
            </section>
        </main>
    );
}
