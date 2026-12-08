import { useEffect, useRef, useState } from "react";
import ErrorBanner from "../ui/ErrorBanner.jsx";
import { updateNotificationPreferences } from "../../services/api.js";
import "./NotificationSettings.css";

const DEFAULT_PREFERENCES = {
    requestCreated: true,
    requestApproved: true,
    requestRejected: true,
    autoApproved: true,
    upcomingEvent: true,
};

const NOTIFICATION_ITEMS = [
    {
        key: "requestCreated",
        label: "Nuova richiesta ricevuta",
        description:
            "Ricevi un'email quando viene inviata una richiesta in attesa di approvazione.",
        role: "responsabile",
    },
    {
        key: "requestApproved",
        label: "Richiesta approvata",
        description:
            "Ricevi un'email quando una tua richiesta viene approvata da un Responsabile.",
        role: "dipendente",
    },
    {
        key: "requestRejected",
        label: "Richiesta rifiutata",
        description:
            "Ricevi un'email quando una tua richiesta viene rifiutata.",
        role: "dipendente",
    },
    {
        key: "autoApproved",
        label: "Richiesta autoapprovata (silenzio assenso)",
        description:
            "Ricevi un'email quando una tua richiesta viene approvata automaticamente alla scadenza.",
        role: "dipendente",
    },
    {
        key: "upcomingEvent",
        label: "Promemoria prima dell'inizio di un evento",
        description:
            "Ricevi un promemoria 7 giorni e 3 giorni prima dell'inizio di ferie, permessi o assenze.",
        role: "all",
    },
];

export default function NotificationSettings({
    currentUser,
    isResponsabile = false,
    onCurrentUserChange,
}) {
    const [pendingKeys, setPendingKeys] = useState({});
    const [errorMessage, setErrorMessage] = useState("");
    const [savedFeedback, setSavedFeedback] = useState(false);
    const feedbackTimerRef = useRef(null);

    useEffect(() => {
        return () => {
            if (feedbackTimerRef.current) {
                clearTimeout(feedbackTimerRef.current);
            }
        };
    }, []);

    const preferences = {
        ...DEFAULT_PREFERENCES,
        ...(currentUser?.notificationPreferences || {}),
    };

    const activeRole = isResponsabile ? "responsabile" : "dipendente";
    const visibleItems = NOTIFICATION_ITEMS.filter(
        (item) => item.role === "all" || item.role === activeRole
    );

    const isAnySaving = Object.keys(pendingKeys).length > 0;

    const applyLocalPreference = (key, value) => {
        onCurrentUserChange?.((prev) =>
            prev
                ? {
                      ...prev,
                      notificationPreferences: {
                          ...DEFAULT_PREFERENCES,
                          ...(prev.notificationPreferences || {}),
                          [key]: value,
                      },
                  }
                : prev
        );
    };

    const handleToggle = async (key) => {
        if (pendingKeys[key]) return;

        const previousValue = Boolean(preferences[key]);
        const nextValue = !previousValue;

        setErrorMessage("");
        setSavedFeedback(false);
        setPendingKeys((prev) => ({ ...prev, [key]: true }));
        applyLocalPreference(key, nextValue);

        try {
            const updatedPreferences = await updateNotificationPreferences({
                [key]: nextValue,
            });
            onCurrentUserChange?.((prev) =>
                prev
                    ? {
                          ...prev,
                          notificationPreferences: {
                              ...DEFAULT_PREFERENCES,
                              ...updatedPreferences,
                          },
                      }
                    : prev
            );

            if (feedbackTimerRef.current) {
                clearTimeout(feedbackTimerRef.current);
            }
            setSavedFeedback(true);
            feedbackTimerRef.current = setTimeout(() => {
                setSavedFeedback(false);
            }, 2500);
        } catch (error) {
            applyLocalPreference(key, previousValue);
            setErrorMessage(
                error?.message ||
                    "Impossibile salvare la preferenza selezionata."
            );
        } finally {
            setPendingKeys((prev) => {
                const next = { ...prev };
                delete next[key];
                return next;
            });
        }
    };

    return (
        <div className="settings-section">
            <div className="settings-section-header">
                <div>
                    <h2>Notifiche email</h2>
                    <p className="settings-section-desc">
                        Scegli quali email automatiche desideri ricevere su{" "}
                        <strong>{currentUser?.email || "il tuo indirizzo"}</strong>.
                    </p>
                </div>

                {(isAnySaving || savedFeedback) && (
                    <span
                        className={`settings-status-badge ${
                            isAnySaving ? "is-inactive" : "is-active"
                        }`}
                        aria-live="polite"
                    >
                        {isAnySaving ? "Salvataggio..." : "Salvato"}
                    </span>
                )}
            </div>

            <ErrorBanner
                message={errorMessage}
                onDismiss={() => setErrorMessage("")}
            />

            <ul className="settings-pref-list">
                {visibleItems.map((item) => {
                    const isChecked = Boolean(preferences[item.key]);
                    const isSavingRow = Boolean(pendingKeys[item.key]);

                    return (
                        <li key={item.key} className="settings-pref-row">
                            <div className="settings-pref-info">
                                <span className="settings-pref-title">
                                    {item.label}
                                </span>
                                <span className="settings-pref-desc">
                                    {item.description}
                                </span>
                            </div>

                            <button
                                type="button"
                                role="switch"
                                aria-checked={isChecked}
                                aria-label={item.label}
                                className={`toggle-switch ${
                                    isChecked ? "is-on" : ""
                                }`}
                                onClick={() => handleToggle(item.key)}
                                disabled={isSavingRow}
                            >
                                <span className="toggle-switch-thumb" />
                            </button>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
