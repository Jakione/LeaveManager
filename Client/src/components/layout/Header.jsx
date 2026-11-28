import AccountMenu from "./AccountMenu.jsx";
import "./Header.css";

const NAV_ITEMS = [
    { id: "dashboard", label: "Dashboard" },
    { id: "requests", label: "Richieste", requiresRequestsEnabled: true },
];

export default function Header({
    user,
    isResponsabile = false,
    requestsEnabled = true,
    pendingRequestsCount = 0,
    activePage,
    onNavigate,
    onLogout,
    onUserChange,
}) {
    const name = user?.name ?? "";

    const visibleNavItems = NAV_ITEMS.filter((item) => {
        if (item.requiresRequestsEnabled) {
            return Boolean(requestsEnabled);
        }
        return true;
    });

    const handleNavClick = (event, pageId) => {
        event.preventDefault();
        onNavigate?.(pageId);
    };

    return (
        <header className="header-container">
            <div className="welcome-box">
                <h3>
                    <span className="username-highlight">Benvenuto</span> {name}
                </h3>
            </div>

            <nav>
                <ul className="nav-list">
                    {visibleNavItems.map((item) => (
                        <li key={item.id}>
                            <a
                                href={`#${item.id}`}
                                className="b"
                                aria-current={activePage === item.id ? "page" : undefined}
                                onClick={(event) => handleNavClick(event, item.id)}
                            >
                                <span>{item.label}</span>
                                {item.id === "requests" && pendingRequestsCount > 0 && (
                                    <span
                                        className="nav-badge"
                                        aria-label={`${pendingRequestsCount} richieste in attesa`}
                                    >
                                        {pendingRequestsCount}
                                    </span>
                                )}
                            </a>
                        </li>
                    ))}
                    <li>
                        <AccountMenu
                            name={name}
                            isResponsabile={isResponsabile}
                            googleConnected={Boolean(user?.googleConnected)}
                            googleEmail={user?.googleEmail ?? null}
                            onUserChange={onUserChange}
                            onNavigate={onNavigate}
                            onLogout={onLogout}
                        />
                    </li>
                </ul>
            </nav>
        </header>
    );
}
