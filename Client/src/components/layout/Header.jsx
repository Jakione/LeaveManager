import AccountMenu from "./AccountMenu.jsx";
import "./Header.css";

const NAV_ITEMS = [
    { id: "dashboard", label: "Dashboard" },
    { id: "requests", label: "Richieste" },
];

export default function Header({ name, activePage, onNavigate, onLogout }) {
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
                    {NAV_ITEMS.map((item) => (
                        <li key={item.id}>
                            <a
                                href={`#${item.id}`}
                                className="b"
                                aria-current={activePage === item.id ? "page" : undefined}
                                onClick={(event) => handleNavClick(event, item.id)}
                            >
                                {item.label}
                            </a>
                        </li>
                    ))}
                    <li>
                        <AccountMenu
                            name={name}
                            onNavigate={onNavigate}
                            onLogout={onLogout}
                        />
                    </li>
                </ul>
            </nav>
        </header>
    );
}
