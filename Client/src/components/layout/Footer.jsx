import "./Footer.css";

const CURRENT_YEAR = new Date().getFullYear();

export default function Footer() {
    return (
        <footer className="footer-container">
            <p className="footer-copy">
                <span className="footer-brand">LeaveManager</span> &copy; {CURRENT_YEAR}
            </p>

            <ul className="footer-links">
                <li><a href="#">Privacy</a></li>
                <li><a href="#">Terms</a></li>
                <li><a href="#">Support</a></li>
            </ul>
        </footer>
    );
}
