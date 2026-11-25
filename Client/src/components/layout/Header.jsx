import AccountMenu from "./AccountMenu.jsx";
import "./Header.css";

export default function Header({ name, onLogout }) {
    return (
        <header className="header-container">
            <div className="welcome-box">
                <h3>
                    <span className="username-highlight">Benvenuto</span> {name}
                </h3>
            </div>

            <nav>
                <ul className="nav-list">
                    <li><a href="#" className="b">Dashboard</a></li>
                    <li><a href="#" className="b">Request</a></li>
                    <li><a href="#" className="b">Setting</a></li>
                    <li><a href="#" className="b">Notification</a></li>
                    <li>
                        <AccountMenu name={name} onLogout={onLogout} />
                    </li>
                </ul>
            </nav>
        </header>
    );
}
