import { useState, useEffect, useRef } from "react";
import defaultUserIcon from "../../assets/default_user_icon.svg";
import {
    disconnectGoogleAccount,
    getGoogleConnectUrl,
} from "../../services/api.js";
import "./AccountMenu.css";

const MENU_ITEMS = [
    { id: "settings", label: "Impostazioni" },
];

export default function AccountMenu({
    name,
    isResponsabile = false,
    googleConnected = false,
    googleEmail = null,
    onUserChange,
    onNavigate,
    onLogout,
}) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
    const [isDisconnectingGoogle, setIsDisconnectingGoogle] = useState(false);
    const [googleError, setGoogleError] = useState("");
    const menuRef = useRef(null);
    const roleLabel = isResponsabile ? "Responsabile" : "Dipendente";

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

    const handleMenuNavigate = (event, pageId) => {
        event.preventDefault();
        setIsMenuOpen(false);
        onNavigate?.(pageId);
    };

    const handleConnectGoogle = () => {
        setGoogleError("");
        window.location.href = getGoogleConnectUrl();
    };

    const handleDisconnectGoogle = async () => {
        if (isDisconnectingGoogle) return;

        setGoogleError("");
        setIsDisconnectingGoogle(true);
        try {
            const updatedUser = await disconnectGoogleAccount();
            if (updatedUser) {
                onUserChange?.(updatedUser);
            } else {
                onUserChange?.((prev) =>
                    prev
                        ? { ...prev, googleConnected: false, googleEmail: null }
                        : prev
                );
            }
        } catch (error) {
            setGoogleError(
                error?.message || "Impossibile scollegare Google Calendar."
            );
        } finally {
            setIsDisconnectingGoogle(false);
        }
    };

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
        <div className="account-menu" ref={menuRef}>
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
                        <span
                            className={`account-role-badge ${
                                isResponsabile ? "is-responsabile" : "is-dipendente"
                            }`}
                        >
                            {roleLabel}
                        </span>
                    </div>

                    <div className="account-google-section">
                        <div className="account-google-header">
                            <span className="account-dropdown-label">
                                Google Calendar
                            </span>
                            {googleConnected && (
                                <span
                                    className="account-google-status"
                                    title="Collegato"
                                >
                                    Attivo
                                </span>
                            )}
                        </div>

                        {googleConnected ? (
                            <div className="account-google-connected">
                                <span
                                    className="account-google-email"
                                    title={googleEmail || "Account Google collegato"}
                                >
                                    {googleEmail || "Account Google collegato"}
                                </span>
                                <button
                                    type="button"
                                    className="account-google-btn disconnect"
                                    onClick={handleDisconnectGoogle}
                                    disabled={isDisconnectingGoogle}
                                >
                                    {isDisconnectingGoogle
                                        ? "Scollegamento..."
                                        : "Scollega"}
                                </button>
                            </div>
                        ) : (
                            <button
                                type="button"
                                className="account-google-btn connect"
                                onClick={handleConnectGoogle}
                            >
                                Collega Google Calendar
                            </button>
                        )}

                        {googleError && (
                            <span className="account-google-error" role="alert">
                                {googleError}
                            </span>
                        )}
                    </div>

                    {MENU_ITEMS.map((item) => (
                        <a
                            key={item.id}
                            href={`#${item.id}`}
                            role="menuitem"
                            className="account-dropdown-item"
                            onClick={(event) => handleMenuNavigate(event, item.id)}
                        >
                            {item.label}
                        </a>
                    ))}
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
        </div>
    );
}
