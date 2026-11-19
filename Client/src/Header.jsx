import './index.css';

export default function Header({ name }) {
    return (
        <header className="header-container">
            <div className="welcome-box">
                <h3><span className="username-highlight">Benvenuto</span>, {name}</h3>
            </div>

            <nav>
                <ul className="nav-list">
                    <li><a href="#" className="b">Home</a></li>
                    <li><a href="#" className="b">About Us</a></li>
                    <li><a href="#" className="b">Contacts</a></li>
                </ul>
            </nav>
        </header>
    );
}
