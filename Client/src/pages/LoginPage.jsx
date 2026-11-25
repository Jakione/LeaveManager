import { useState } from "react";
import { login } from "../services/api";
import ErrorBanner from "../components/ui/ErrorBanner";
import "./LoginPage.css";

export default function LoginPage({ onLoginSuccess }) {
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [remember, setRemember] = useState(false);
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
                remember,
            });
            onLoginSuccess?.(user);
        } catch (err) {
            console.error("Error during login:", err);
            setError(
                err.status
                    ? err.message
                    : "Unable to reach the server. Please try again."
            );
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <main className="centered-page">
            <section className="wrap login-card">
                <div className="login-header">
                    <span className="badge">LeaveManager</span>
                    <h1>Sign in</h1>
                    <p>Enter your credentials to access the calendar.</p>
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
                            placeholder="name@example.com"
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
                            placeholder="Enter your password"
                            autoComplete="current-password"
                            required
                            disabled={isSubmitting}
                        />
                    </div>

                    <label className="login-remember">
                        <input
                            type="checkbox"
                            checked={remember}
                            onChange={(e) => setRemember(e.target.checked)}
                            disabled={isSubmitting}
                        />
                        <span>Remember me</span>
                    </label>

                    <ErrorBanner message={error} />

                    <button
                        type="submit"
                        className="b primary login-submit"
                        disabled={isSubmitting}
                    >
                        {isSubmitting ? "Signing in..." : "Sign in"}
                    </button>
                </form>
            </section>
        </main>
    );
}
