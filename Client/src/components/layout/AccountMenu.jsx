import { useState, useEffect, useRef } from "react";
import defaultUserIcon from "../../assets/default_user_icon.svg";
import "./AccountMenu.css";

const MENU_ITEMS = [
    { id: "settings", label: "Impostazioni" },
];

export default function AccountMenu({
    name,
    isResponsabile = false,
    onNavigate,
    onLogout,
}) {
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [isLoggingOut, setIsLoggingOut] = useState(false);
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