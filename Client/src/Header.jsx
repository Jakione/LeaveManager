import { useState, useEffect, useRef } from "react";
import defaultUserIcon from "./assets/default_user_icon.svg";
import "./Header.css";

export default function Header({ name, onLogout }) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const menuRef = useRef(null);

    useEffect(() => {
        if (!isMenuOpen) return;

        const handleClickOutside = (event) => {
            if (menuRef.current && !menuRef.current.contains(event.target)) {
                setIsMenuOpen(false);
            }
        };

        const handleKeyDown = (event) => {
            if (event.key === "Escape") {
                setIsMenuOpen(false);
            }
        };

        document.addEventListener("mousedown", handleClickOutside);
        document.addEventListener("keydown", handleKeyDown);

        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
            document.removeEventListener("keydown", handleKeyDown);
        };
    }, [isMenuOpen]);

    const handleLogoutClick = async () => {
        if (!onLogout || isLoggingOut) return;

        setIsLoggingOut(true);
        try {
            await onLogout();
        } finally {
            setIsLoggingOut(false);
            setIsMenuOpen(false);
        }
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
                    <li><a href="#" className="b">Dashboard</a></li>
                    <li><a href="#" className="b">Request</a></li>
                    <li><a href="#" className="b">Setting</a></li>
                    <li><a href="#" className="b">Notification</a></li>
                    <li className="account-menu" ref={menuRef}>
                        <button
                            type="button"
                            className="account-trigger"
                            aria-label="Apri menu account"
                            aria-haspopup="menu"
                            aria-expanded={isMenuOpen}
                            onClick={() => setIsMenuOpen((prev) => !prev)}
                        >
                            <span className="account-avatar">
                                <img src={defaultUserIcon} alt="" aria-hidden="true" />
                            </span>
                            <span className="sandwich-icon" aria-hidden="true">
                                <span />
                                <span />
                                <span />
                            </span>
                        </button>

                        {isMenuOpen && (
                            <div className="account-dropdown" role="menu">
                                <div className="account-dropdown-header">
                                    <span className="account-dropdown-label">Account</span>
                                    <span className="account-dropdown-name">{name}</span>
                                </div>
                                <button
                                    type="button"
                                    role="menuitem"
                                    className="account-dropdown-item logout"
                                    onClick={handleLogoutClick}
                                    disabled={isLoggingOut}
                                >
                                    {isLoggingOut ? "Logout in corso..." : "Logout"}
                                </button>
                            </div>
                        )}
                    </li>
                </ul>
            </nav>
        </header>
    );
}
