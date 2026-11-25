import AccountMenu from "./AccountMenu.jsx";
import "./Header.css";

export default function Header({ name, onNavigate, onLogout }) {
    const handleDashboardClick = (event) => {
        event.preventDefault();
        onNavigate?.("dashboard");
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
                    <li>
                        <a href="#dashboard" className="b" onClick={handleDashboardClick}>
                            Dashboard
                        </a>
                    </li>
                    <li><a href="#" className="b">Richieste</a></li>
                    <li>
                        <AccountMenu
                            name={name}
                            onOpenSettings={() => onNavigate?.("settings")}
                            onLogout={onLogout}
                        />
                    </li>
                </ul>
            </nav>
        </header>
    );
}
