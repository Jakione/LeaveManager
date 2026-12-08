import { useEffect, useRef, useState } from "react";
import ErrorBanner from "../ui/ErrorBanner.jsx";
import {
    getSettings,
    getUsers,
    updateSettings,
    updateUserRole,
} from "../../services/api.js";
import "./ResponsabileSettings.css";

export default function ResponsabileSettings({
    currentUserId,
    onCurrentUserChange,
    requestsEnabled = true,
    onRequestsEnabledChange,
    pendingRequestsCount = 0,
    onRefreshPendingCount,
    onNavigate,
}) {
    const [isSavingSettings, setIsSavingSettings] = useState(false);
    const [settingsError, setSettingsError] = useState("");
    const [autoApproveEnabled, setAutoApproveEnabled] = useState(false);
    const [autoApproveDays, setAutoApproveDays] = useState("3");

    const [users, setUsers] = useState(null);
    const [updatingUserId, setUpdatingUserId] = useState(null);
    const [usersError, setUsersError] = useState("");
    const isLoadingUsers = users === null && !usersError;
    const refreshPendingCountRef = useRef(onRefreshPendingCount);

    useEffect(() => {
        refreshPendingCountRef.current = onRefreshPendingCount;
    }, [onRefreshPendingCount]);

    useEffect(() => {
        let isCancelled = false;

        refreshPendingCountRef.current?.();

        Promise.all([getUsers(), getSettings().catch(() => null)])
            .then(([loadedUsers, settings]) => {
                if (isCancelled) return;
                setUsers(loadedUsers);
                if (settings) {
                    setAutoApproveEnabled(Boolean(settings.autoApproveEnabled));
                    setAutoApproveDays(String(settings.autoApproveDays ?? 3));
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

    const hasBlockingPendingRequests =
        Boolean(requestsEnabled) && pendingRequestsCount > 0;

    const saveSettingsPatch = async (patch) => {
        setSettingsError("");
        setIsSavingSettings(true);
        try {
            const updated = await updateSettings(patch);
            onRequestsEnabledChange?.(Boolean(updated.requestsEnabled));
            setAutoApproveEnabled(Boolean(updated.autoApproveEnabled));
            setAutoApproveDays(String(updated.autoApproveDays ?? 3));
            onRefreshPendingCount?.();
        } catch (error) {
            setSettingsError(
                error?.message || "Impossibile aggiornare le impostazioni."
            );
            onRefreshPendingCount?.();
        } finally {
            setIsSavingSettings(false);
        }
    };

    const handleToggleRequestsSystem = () => {
        if (isSavingSettings || hasBlockingPendingRequests) return;
        saveSettingsPatch({ requestsEnabled: !requestsEnabled });
    };

    const handleToggleAutoApprove = () => {
        if (isSavingSettings) return;
        saveSettingsPatch({ autoApproveEnabled: !autoApproveEnabled });
    };

    const commitAutoApproveDays = () => {
        const parsed = Number.parseInt(autoApproveDays, 10);
        if (Number.isNaN(parsed) || parsed < 1 || parsed > 365) {
            setSettingsError("Inserisci un numero di giorni compreso tra 1 e 365.");
            return;
        }
        saveSettingsPatch({ autoApproveDays: parsed });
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
                        className={`toggle-switch ${
                            requestsEnabled ? "is-on" : ""
                        }`}
                        onClick={handleToggleRequestsSystem}
                        disabled={isSavingSettings || hasBlockingPendingRequests}
                    >
                        <span className="toggle-switch-thumb" />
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

                {hasBlockingPendingRequests && (
                    <div className="settings-pending-warning" role="status">
                        <span>
                            <strong>Disattivazione bloccata:</strong> ci sono{" "}
                            {pendingRequestsCount === 1
                                ? "1 richiesta in attesa"
                                : `${pendingRequestsCount} richieste in attesa`}
                            . Approva, rifiuta o annulla tutte le richieste in sospeso
                            prima di disattivare il sistema.
                        </span>
                        <button
                            type="button"
                            className="settings-pending-link"
                            onClick={() => onNavigate?.("requests")}
                        >
                            Gestisci richieste
                        </button>
                    </div>
                )}

                <ErrorBanner
                    message={settingsError}
                    onDismiss={() => setSettingsError("")}
                />
            </div>

            <div className="settings-section">
                <div className="settings-section-header">
                    <div>
                        <h2>Silenzio assenso</h2>
                        <p className="settings-section-desc">
                            Approva automaticamente le richieste ancora in attesa
                            una volta trascorsi i giorni indicati dalla creazione.
                        </p>
                    </div>

                    <div className="settings-toggle-controls">
                        {autoApproveEnabled && (
                            <label className="settings-days-control">
                                <input
                                    type="number"
                                    min={1}
                                    max={365}
                                    aria-label="Giorni per il silenzio assenso"
                                    value={autoApproveDays}
                                    disabled={isSavingSettings}
                                    onChange={(e) => setAutoApproveDays(e.target.value)}
                                    onBlur={commitAutoApproveDays}
                                    onKeyDown={(e) => {
                                        if (e.key === "Enter") {
                                            e.currentTarget.blur();
                                        }
                                    }}
                                />
                                <span>giorni</span>
                            </label>
                        )}

                        <button
                            type="button"
                            role="switch"
                            aria-checked={autoApproveEnabled}
                            aria-label="Attiva o disattiva il silenzio assenso"
                            className={`toggle-switch ${
                                autoApproveEnabled ? "is-on" : ""
                            }`}
                            onClick={handleToggleAutoApprove}
                            disabled={isSavingSettings}
                        >
                            <span className="toggle-switch-thumb" />
                        </button>
                    </div>
                </div>

                <div className="settings-status-row">
                    <span
                        className={`settings-status-badge ${
                            autoApproveEnabled ? "is-active" : "is-inactive"
                        }`}
                    >
                        {autoApproveEnabled ? "Attivo" : "Disattivato"}
                    </span>
                    <span className="settings-status-hint">
                        {autoApproveEnabled
                            ? requestsEnabled
                                ? `Le richieste in attesa vengono accettate dopo ${autoApproveDays || 1} giorni.`
                                : "Configurato, ma il sistema di richieste è attualmente disattivato."
                            : "Le richieste restano in attesa finché un Responsabile non le esamina."}
                    </span>
                </div>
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
                                        className="ui-select settings-role-select"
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
