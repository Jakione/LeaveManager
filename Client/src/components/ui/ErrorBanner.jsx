import './Banner.css';

export default function ErrorBanner({ message, onDismiss }) {
    if (!message) {
        return null;
    }

    return (
        <div className="banner banner-error" role="alert">
            <span className="banner-text">{message}</span>
            {onDismiss && (
                <button
                    type="button"
                    className="banner-dismiss"
                    onClick={onDismiss}
                >
                    Chiudi
                </button>
            )}
        </div>
    );
}
