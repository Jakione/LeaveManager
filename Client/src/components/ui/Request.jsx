import { useState } from "react";
import {
    EVENT_TYPE_LABELS,
    formatDateRange,
    formatIsoTimestamp,
    getValidEventType,
} from "../../utils/calendarUtils.js";
import "./Request.css";

const REQUEST_TYPE_LABELS = {
    create: "Nuova assenza",
    update: "Modifica evento",
    delete: "Eliminazione evento",
};

const STATUS_LABELS = {
    pending: "In attesa",
    approved: "Approvata",
    rejected: "Rifiutata",
};

export default function Request({
    request,
    isOwner = false,
    isResponsabile = false,
    isBusy = false,
    onApprove,
    onReject,
    onEdit,
    onCancel,
}) {
    const [confirmCancel, setConfirmCancel] = useState(false);

    const status = request.status || "pending";
    const isPending = status === "pending";
    const requestType = request.requestType || "create";
    const eventType = getValidEventType(request.eventType);
    const canModifyOwnPending = isPending && isOwner;
    const canEditFields = canModifyOwnPending && requestType !== "delete";

    const createdLabel = formatIsoTimestamp(request.createdAt);
    const reviewedLabel = formatIsoTimestamp(request.reviewedAt);

    const handleCancelClick = async () => {
        if (isBusy) return;
        if (!confirmCancel) {
            setConfirmCancel(true);
            return;
        }
        try {
            await onCancel?.(request.id);
        } finally {
            setConfirmCancel(false);
        }
    };

    return (
        <li
            className={`request-item is-${status}`}
            style={{ "--user-color": request.userColor || "var(--accent)" }}
        >
            <div className="request-item-top">
                <div className="request-user-info">
                    <span className="request-user-dot" aria-hidden="true" />
                    <span className="request-user-name">
                        {request.user || "Utente"}
                    </span>
                    {isOwner && (
                        <span className="badge request-you-badge">Tu</span>
                    )}
                </div>

                <div className="request-badges">
                    {requestType !== "create" && (
                        <span className={`request-action-pill is-${requestType}`}>
                            {REQUEST_TYPE_LABELS[requestType] ?? requestType}
                        </span>
                    )}
                    <span className={`request-event-pill is-${eventType}`}>
                        {EVENT_TYPE_LABELS[eventType]}
                    </span>
                    <span className={`request-status-pill is-${status}`}>
                        {STATUS_LABELS[status] ?? status}
                    </span>
                </div>
            </div>

            <div className="request-item-body">
                <h3 className="request-title">{request.title}</h3>
                <p className="request-dates">
                    {formatDateRange(
                        request.startDate,
                        request.endDate,
                        request.startTime,
                        request.endTime
                    )}
                </p>
            </div>

            <div className="request-item-footer">
                <span className="request-meta-text">
                    {createdLabel ? `Inviata il ${createdLabel}` : ""}
                    {!isPending && request.reviewedBy && (
                        <>
                            {createdLabel ? " · " : ""}
                            {status === "approved" ? "Approvata" : "Rifiutata"} da{" "}
                            <strong>{request.reviewedBy}</strong>
                            {reviewedLabel ? ` (${reviewedLabel})` : ""}
                        </>
                    )}
                </span>

                {isPending && (isResponsabile || canModifyOwnPending) && (
                    <div className="request-item-actions">
                        {canEditFields && (
                            <button
                                type="button"
                                className="b request-btn-small"
                                disabled={isBusy}
                                onClick={() => onEdit?.(request)}
                            >
                                Modifica
                            </button>
                        )}

                        {canModifyOwnPending && (
                            <button
                                type="button"
                                className={`b request-btn-small request-btn-danger ${
                                    confirmCancel ? "confirm" : ""
                                }`}
                                disabled={isBusy}
                                onClick={handleCancelClick}
                                onBlur={() => setConfirmCancel(false)}
                            >
                                {confirmCancel
                                    ? "Conferma annullamento"
                                    : "Annulla"}
                            </button>
                        )}

                        {isResponsabile && (
                            <>
                                <button
                                    type="button"
                                    className="b request-btn-small request-btn-danger"
                                    disabled={isBusy}
                                    onClick={() => onReject?.(request.id)}
                                >
                                    Rifiuta
                                </button>
                                <button
                                    type="button"
                                    className="b primary request-btn-small request-btn-approve"
                                    disabled={isBusy}
                                    onClick={() => onApprove?.(request.id)}
                                >
                                    Approva
                                </button>
                            </>
                        )}
                    </div>
                )}
            </div>
        </li>
    );
}