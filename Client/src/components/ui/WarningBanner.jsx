import './WarningBanner.css';

export default function WarningBanner({
    message,
    title = 'Attenzione:',
    onDismiss,
}) {
    if (!message) {
        return null;
    }

    return (
        <div className="warning-banner" role="status">
            <span className="warning-banner-text">
                {title && <strong>{title} </strong>}
                {message}
            </span>
            {onDismiss && (
                <button
                    type="button"
                    className="warning-banner-dismiss"
                    onClick={onDismiss}
                >
                    Chiudi
                </button>
            )}
        </div>
    );
}
