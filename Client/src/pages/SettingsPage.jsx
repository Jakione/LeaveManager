import { DEFAULT_PAGE } from "./pages.js";
import "./SettingsPage.css";

export default function SettingsPage({ currentUser, onNavigate }) {
    return (
        <main className="settings-page">
            <section className="wrap settings-card">
                <div className="settings-header">
                    <span className="badge">Account</span>
                    <h1>Settings</h1>
                    <p>
                        Preferenze e configurazione del profilo di {currentUser?.name}.
                    </p>
                </div>

                <div className="settings-placeholder">
                    <p>I settaggi verranno aggiunti qui prossimamente.</p>
                </div>

                <div className="settings-actions">
                    <button
                        type="button"
                        className="b"
                        onClick={() => onNavigate?.(DEFAULT_PAGE)}
                    >
                        Torna alla Dashboard
                    </button>
                </div>
            </section>
        </main>
    );
}
