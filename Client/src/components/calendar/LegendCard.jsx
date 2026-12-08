import { useMemo } from "react";
import "./LegendCard.css";

export default function LegendCard({
    users,
    currentUserId = null,
    hiddenUserIds = new Set(),
    getUserColor,
    onToggleUser,
    googleConnected = false,
    showGoogleEvents = true,
    onToggleGoogleEvents,
}) {
    const sortedUsers = useMemo(() => {
        return [...users].sort((a, b) => {
            if (currentUserId != null) {
                if (a.userId === currentUserId) return -1;
                if (b.userId === currentUserId) return 1;
            }
            return a.name.localeCompare(b.name, "it", { sensitivity: "base" });
        });
    }, [users, currentUserId]);

    return (
        <div className="wrap legend-card">
            <h3>Legenda</h3>

            <div className="legend-list" role="list">
                {sortedUsers.length === 0 ? (
                    <span>Nessun utente disponibile</span>
                ) : (
                    sortedUsers.map((user) => {
                        const userColor = getUserColor ? getUserColor(user.userId) : user.color;
                        const isVisible = !hiddenUserIds.has(user.userId);
                        const isCurrentUser =
                            currentUserId != null && user.userId === currentUserId;

                        return (
                            <label
                                key={user.userId}
                                className={`legend-item ${isVisible ? "" : "is-hidden"} ${isCurrentUser ? "is-current" : ""}`}
                                role="listitem"
                                style={{ "--user-color": userColor }}
                            >
                                <input
                                    type="checkbox"
                                    className="legend-toggle"
                                    checked={isVisible}
                                    onChange={() => onToggleUser?.(user.userId)}
                                    aria-label={`${isVisible ? "Nascondi" : "Mostra"} eventi di ${user.name}`}
                                />
                                <span className="legend-name">
                                    {user.name}
                                    {isCurrentUser && (
                                        <span className="badge legend-you-tag">Tu</span>
                                    )}
                                </span>
                            </label>
                        );
                    })
                )}
            </div>

            {googleConnected && (
                <div className="legend-google-section">
                    <label
                        className={`legend-item legend-google-item ${
                            showGoogleEvents ? "" : "is-hidden"
                        }`}
                    >
                        <input
                            type="checkbox"
                            className="legend-toggle legend-google-toggle"
                            checked={showGoogleEvents}
                            onChange={() => onToggleGoogleEvents?.()}
                        />
                        <span className="legend-name">Mostra Google Calendar</span>
                    </label>
                </div>
            )}
        </div>
    );
}
