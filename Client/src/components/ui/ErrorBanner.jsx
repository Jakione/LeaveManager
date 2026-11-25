import './ErrorBanner.css';

export default function ErrorBanner({ message, onDismiss }) {
    if (!message) {
        return null;
    }

    return (
        <div className="error-banner" role="alert">
            <span className="error-banner-text">{message}</span>
            {onDismiss && (
                <button
                    type="button"
                    className="error-banner-dismiss"
                    onClick={onDismiss}
                >
                    Chiudi
                </button>
            )}
        </div>
    );
}
