import { useEffect, useState } from "react";
import UserColorRow from "../components/settings/UserColorRow.jsx";
import ErrorBanner from "../components/ui/ErrorBanner.jsx";
import {
    getDefaultUserColors,
    getUsers,
    updateUserColor,
} from "../services/api.js";
import "./UserColorsPage.css";

export default function UserColorsPage({
    currentUser,
    onCurrentUserChange,
    onNavigate,
}) {
    const [users, setUsers] = useState(null);
    const [defaultColors, setDefaultColors] = useState([]);
    const [savingUserId, setSavingUserId] = useState(null);
    const [error, setError] = useState("");

    const isLoading = users === null && !error;
    const currentUserId = currentUser?.userId ?? null;

    useEffect(() => {
        let isCancelled = false;

        Promise.all([getUsers(), getDefaultUserColors()])
            .then(([loadedUsers, palette]) => {
                if (isCancelled) return;
                setUsers(loadedUsers);
                setDefaultColors(palette);
            })
            .catch((err) => {
                if (!isCancelled) {
                    setUsers([]);
                    setError(
                        err?.message ||
                            "Impossibile caricare gli utenti e la palette colori."
                    );
                }
            });

        return () => {
            isCancelled = true;
        };
    }, []);

    const handleSaveUserColor = async (userId, nextColor) => {
        if (savingUserId !== null) return false;

        setError("");
        setSavingUserId(userId);

        try {
            const updatedUser = await updateUserColor(userId, nextColor);

            setUsers((prevUsers) =>
                (prevUsers ?? []).map((user) =>
                    user.userId === updatedUser.userId ? updatedUser : user
                )
            );

            if (updatedUser.userId === currentUserId) {
                onCurrentUserChange?.((prev) =>
                    prev ? { ...prev, color: updatedUser.color } : prev
                );
            }

            return true;
        } catch (err) {
            setError(
                err?.message || "Impossibile aggiornare il colore dell'utente."
            );
            return false;
        } finally {
            setSavingUserId(null);
        }
    };

    return (
        <main className="user-colors-page">
            <section className="wrap user-colors-card">
                <div className="user-colors-header">
                    <span className="badge">Gestione utenti</span>
                    <h1>Colori utenti</h1>
                    <p>
                        Personalizza il colore con cui gli eventi di ciascun
                        utente compaiono sul calendario e nella legenda.
                    </p>
                </div>

                <div className="user-colors-section">
                    <div className="user-colors-section-header">
                        <h2>Assegnazione colori</h2>
                        <p>
                            Scegli uno dei colori predefiniti oppure seleziona un
                            colore personalizzato dal color picker, poi premi{" "}
                            <strong>Salva</strong>.
                        </p>
                    </div>

                    <ErrorBanner
                        message={error}
                        onDismiss={() => setError("")}
                    />

                    {isLoading ? (
                        <p className="user-colors-muted">
                            Caricamento utenti...
                        </p>
                    ) : (users ?? []).length === 0 ? (
                        <p className="user-colors-muted">
                            Nessun utente registrato.
                        </p>
                    ) : (
                        <ul className="user-colors-list">
                            {(users ?? []).map((user) => (
                                <UserColorRow
                                    key={user.userId}
                                    user={user}
                                    defaultColors={defaultColors}
                                    isSelf={user.userId === currentUserId}
                                    isBusy={savingUserId !== null}
                                    isSaving={savingUserId === user.userId}
                                    onSave={handleSaveUserColor}
                                    onClearError={
                                        error ? () => setError("") : undefined
                                    }
                                />
                            ))}
                        </ul>
                    )}
                </div>

                <div className="user-colors-footer">
                    <button
                        type="button"
                        className="b"
                        onClick={() => onNavigate?.("settings")}
                        disabled={savingUserId !== null}
                    >
                        Torna alle Impostazioni
                    </button>
                </div>
            </section>
        </main>
    );
}
