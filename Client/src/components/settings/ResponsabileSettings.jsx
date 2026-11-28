import { useEffect, useState } from "react";
import ErrorBanner from "../ui/ErrorBanner.jsx";
import { getUsers, updateSettings, updateUserRole } from "../../services/api.js";

export default function ResponsabileSettings({
    currentUserId,
    onCurrentUserChange,
    requestsEnabled = true,
    onRequestsEnabledChange,
    onNavigate,
}) {
    const [isSavingSettings, setIsSavingSettings] = useState(false);
    const [settingsError, setSettingsError] = useState("");

    const [users, setUsers] = useState(null);
    const [updatingUserId, setUpdatingUserId] = useState(null);
    const [usersError, setUsersError] = useState("");
    const isLoadingUsers = users === null && !usersError;

    useEffect(() => {
        let isCancelled = false;

        getUsers()
            .then((loadedUsers) => {
                if (!isCancelled) {
                    setUsers(loadedUsers);
                }
            })
            .catch((error) => {
                if (!isCancelled) {
                    setUsers([]);
                    setUsersError(
                        error?.message || "Impossibile caricare la lista utenti."
                    );
                }
            });

        return () => {
            isCancelled = true;
        };
    }, []);

    const handleToggleRequestsSystem = async () => {
        if (isSavingSettings) return;

        const nextValue = !requestsEnabled;
        setSettingsError("");
        setIsSavingSettings(true);

        try {
            const updated = await updateSettings({ requestsEnabled: nextValue });
            onRequestsEnabledChange?.(Boolean(updated.requestsEnabled));
        } catch (error) {
            setSettingsError(
                error?.message || "Impossibile aggiornare le impostazioni."
            );
        } finally {
            setIsSavingSettings(false);
        }
    };

    const handleRoleChange = async (targetUserId, nextRole) => {
        if (updatingUserId !== null) return;

        setUsersError("");
        setUpdatingUserId(targetUserId);

        try {
            const updatedUser = await updateUserRole(targetUserId, nextRole);
            setUsers((prevUsers) =>
                (prevUsers ?? []).map((user) =>
                    user.userId === updatedUser.userId ? updatedUser : user
                )
            );

            if (updatedUser.userId === currentUserId) {
                onCurrentUserChange?.((prev) =>
                    prev ? { ...prev, role: updatedUser.role } : prev
                );
            }
        } catch (error) {
            setUsersError(
                error?.message || "Impossibile aggiornare il ruolo dell'utente."
            );
        } finally {
            setUpdatingUserId(null);
        }
    };

    return (
        <>
            <div className="settings-section">
                <div className="settings-section-header">
                    <div>
                        <h2>Sistema di richieste</h2>
                        <p className="settings-section-desc">
                            Quando è attivo, i dipendenti inviano richieste di
                            assenza che devono essere approvate da un Responsabile
                            prima di comparire sul calendario.
                        </p>
                    </div>

                    <button
                        type="button"
                        role="switch"
                        aria-checked={Boolean(requestsEnabled)}
                        aria-label="Attiva o disattiva il sistema di richieste"
                        className={`settings-switch ${
                            requestsEnabled ? "is-on" : ""
                        }`}
                        onClick={handleToggleRequestsSystem}
                        disabled={isSavingSettings}
                    >
                        <span className="settings-switch-thumb" />
                    </button>
                </div>

                <div className="settings-status-row">
                    <span
                        className={`settings-status-badge ${
                            requestsEnabled ? "is-active" : "is-inactive"
                        }`}
                    >
                        {requestsEnabled ? "Attivo" : "Disattivato"}
                    </span>
                    <span className="settings-status-hint">
                        {isSavingSettings
                            ? "Salvataggio in corso..."
                            : requestsEnabled
                              ? "La pagina Richieste è attiva per tutti i Responsabili."
                              : "I dipendenti possono aggiungere e modificare direttamente i propri eventi."}
                    </span>
                </div>

                <ErrorBanner
                    message={settingsError}
                    onDismiss={() => setSettingsError("")}
                />
            </div>

            <div className="settings-section">
                <div className="settings-section-header">
                    <div>
                        <h2>Ruoli utenti</h2>
                        <p className="settings-section-desc">
                            Assegna il ruolo di Responsabile o Dipendente agli
                            account registrati.
                        </p>
                    </div>
                </div>

                <ErrorBanner
                    message={usersError}
                    onDismiss={() => setUsersError("")}
                />

                {isLoadingUsers ? (
                    <p className="settings-muted-note">
                        Caricamento utenti...
                    </p>
                ) : (
                    <ul className="settings-users-list">
                        {(users ?? []).map((user) => {
                            const isSelf = user.userId === currentUserId;
                            const isRowBusy = updatingUserId === user.userId;

                            return (
                                <li
                                    key={user.userId}
                                    className="settings-user-row"
                                >
                                    <div className="settings-user-ident">
                                        <span
                                            className="profile-color-dot"
                                            style={{
                                                backgroundColor:
                                                    user.color ||
                                                    "var(--accent)",
                                            }}
                                            aria-hidden="true"
                                        />
                                        <span className="settings-user-name">
                                            {user.name}
                                        </span>
                                        {isSelf && (
                                            <span className="badge settings-self-badge">
                                                Tu
                                            </span>
                                        )}
                                    </div>

                                    <select
                                        className="settings-role-select"
                                        aria-label={`Ruolo di ${user.name}`}
                                        value={user.role || "dipendente"}
                                        disabled={updatingUserId !== null}
                                        onChange={(event) =>
                                            handleRoleChange(
                                                user.userId,
                                                event.target.value
                                            )
                                        }
                                    >
                                        <option value="dipendente">
                                            {isRowBusy
                                                ? "Salvataggio..."
                                                : "Dipendente"}
                                        </option>
                                        <option value="responsabile">
                                            {isRowBusy
                                                ? "Salvataggio..."
                                                : "Responsabile"}
                                        </option>
                                    </select>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>

            <div className="settings-section">
                <div className="settings-section-header settings-register-header">
                    <div>
                        <h2>Colori utenti</h2>
                        <p className="settings-section-desc">
                            Personalizza il colore associato a ciascun utente sul
                            calendario scegliendo dai colori predefiniti o con il
                            color picker.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="b primary settings-register-btn"
                        onClick={() => onNavigate?.("userColors")}
                    >
                        Gestisci colori
                    </button>
                </div>
            </div>

            <div className="settings-section">
                <div className="settings-section-header settings-register-header">
                    <div>
                        <h2>Registrazione utenti</h2>
                        <p className="settings-section-desc">
                            Crea un nuovo account dipendente o responsabile per
                            consentire l&apos;accesso al calendario.
                        </p>
                    </div>

                    <button
                        type="button"
                        className="b primary settings-register-btn"
                        onClick={() => onNavigate?.("registerUser")}
                    >
                        Registra nuovo utente
                    </button>
                </div>
            </div>
        </>
    );
}
