import "./LegendCard.css";

const DEFAULT_USER_COLOR = "#9b4d96";

export default function LegendCard({ users }) {
    return (
        <div className="wrap legend-card">
            <h3>Legenda</h3>

            <div className="legend-list" role="list">
                {users.length === 0 ? (
                    <span>No users available</span>
                ) : (
                    users.map((user) => {
                        const userColor = user.color ?? DEFAULT_USER_COLOR;

                        return (
                            <div
                                key={user.userId}
                                className="legend-item"
                                role="listitem"
                            >
                                <span
                                    className="legend-swatch"
                                    style={{ backgroundColor: userColor }}
                                    aria-hidden="true"
                                />
                                <span>{user.name}</span>
                            </div>
                        );
                    })
                )}
            </div>
        </div>
    );
}