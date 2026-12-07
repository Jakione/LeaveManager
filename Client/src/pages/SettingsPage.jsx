import NotificationSettings from "../components/settings/NotificationSettings.jsx";
import PasswordSettings from "../components/settings/PasswordSettings.jsx";
import ResponsabileSettings from "../components/settings/ResponsabileSettings.jsx";
import { DEFAULT_PAGE } from "./pages.js";
import "./SettingsPage.css";

export default function SettingsPage({
    currentUser,
    isResponsabile = false,
    onCurrentUserChange,
    requestsEnabled = true,
    onRequestsEnabledChange,
    pendingRequestsCount = 0,
    onRefreshPendingCount,
    onNavigate,
}) {
    const roleLabel = isResponsabile ? "Responsabile" : "Dipendente";

    return (
        <main className="settings-page">
            <section className="wrap settings-card">
                <div className="settings-header">
                    <span className="badge">Account</span>
                    <h1>Impostazioni</h1>
                    <p>
                        Informazioni del profilo e configurazione per{" "}
                        <strong>{currentUser?.name}</strong>.
                    </p>
                </div>

                <div className="settings-section">
                    <div className="settings-section-header">
                        <h2>Profilo utente</h2>
                    </div>

                    <dl className="profile-info-list">
                        <div className="profile-info-row">
                            <dt>Nome</dt>
                            <dd className="profile-user-value">
                                <span
                                    className="profile-color-dot"
                                    style={{
                                        backgroundColor:
                                            currentUser?.color || "var(--accent)",
                                    }}
                                    aria-hidden="true"
                                />
                                <span>{currentUser?.name}</span>
                            </dd>
                        </div>

                        <div className="profile-info-row">
                            <dt>Email</dt>
                            <dd>{currentUser?.email || "—"}</dd>
                        </div>

                        <div className="profile-info-row">
                            <dt>Ruolo</dt>
                            <dd>
                                <span
                                    className={`settings-role-pill ${
                                        isResponsabile
                                            ? "is-responsabile"
                                            : "is-dipendente"
                                    }`}
                                >
                                    {roleLabel}
                                </span>
                            </dd>
                        </div>
                    </dl>
                </div>

                <PasswordSettings onCurrentUserChange={onCurrentUserChange} />

                <NotificationSettings
                    currentUser={currentUser}
                    isResponsabile={isResponsabile}
                    onCurrentUserChange={onCurrentUserChange}
                />

                {isResponsabile && (
                    <ResponsabileSettings
                        currentUserId={currentUser?.userId}
                        onCurrentUserChange={onCurrentUserChange}
                        requestsEnabled={requestsEnabled}
                        onRequestsEnabledChange={onRequestsEnabledChange}
                        pendingRequestsCount={pendingRequestsCount}
                        onRefreshPendingCount={onRefreshPendingCount}
                        onNavigate={onNavigate}
                    />
                )}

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
