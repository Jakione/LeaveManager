import './Banner.css';

export default function WarningBanner({
    message,
    title = 'Attenzione:',
    onDismiss,
}) {
    if (!message) {
        return null;
    }

    return (
        <div className="banner banner-warning" role="status">
            <span className="banner-text">
                {title && <strong>{title} </strong>}
                {message}
            </span>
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
