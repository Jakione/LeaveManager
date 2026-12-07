import { useEffect, useMemo, useState } from "react";
import EventModal from "../components/calendar/EventModal.jsx";
import ErrorBanner from "../components/ui/ErrorBanner.jsx";
import Request from "../components/ui/Request.jsx";
import {
    approveRequest,
    cancelRequest,
    getRequests,
    rejectRequest,
    updateRequest,
} from "../services/api.js";
import { DEFAULT_PAGE } from "./pages.js";
import "./RequestsPage.css";

const FILTER_TABS = [
    { id: "pending", label: "In attesa" },
    { id: "history", label: "Storico" },
    { id: "mine", label: "Le mie" },
    { id: "all", label: "Tutte" },
];

export default function RequestsPage({
    currentUser,
    isResponsabile = false,
    onRefreshPendingCount,
    onNavigate,
}) {
    const [requests, setRequests] = useState(null);
    const [activeFilter, setActiveFilter] = useState("pending");
    const [error, setError] = useState("");
    const [busyRequestId, setBusyRequestId] = useState(null);
    const [editingRequest, setEditingRequest] = useState(null);

    const isLoading = requests === null && !error;
    const currentUserId = currentUser?.userId ?? null;

    useEffect(() => {
        let isCancelled = false;

        getRequests()
            .then((loadedRequests) => {
                if (!isCancelled) {
                    setRequests(loadedRequests);
                }
            })
            .catch((err) => {
                if (!isCancelled) {
                    setRequests([]);
                    setError(
                        err?.message || "Impossibile caricare le richieste."
                    );
                }
            });

        return () => {
            isCancelled = true;
        };
    }, []);

    const counts = useMemo(() => {
        const list = requests ?? [];
        let pending = 0;
        let history = 0;
        let mine = 0;

        for (const req of list) {
            if (req.status === "pending") {
                pending += 1;
            } else {
                history += 1;
            }
            if (req.userId === currentUserId) {
                mine += 1;
            }
        }

        return {
            pending,
            history,
            mine,
            all: list.length,
        };
    }, [requests, currentUserId]);

    const filteredRequests = useMemo(() => {
        const list = requests ?? [];
        if (activeFilter === "pending") {
            return list.filter((req) => req.status === "pending");
        }
        if (activeFilter === "history") {
            return list.filter((req) => req.status !== "pending");
        }
        if (activeFilter === "mine") {
            return list.filter((req) => req.userId === currentUserId);
        }
        return list;
    }, [requests, activeFilter, currentUserId]);

    const refreshRequestsAfterConflict = async (fallbackErrorMessage, err) => {
        if (err?.status === 404 || err?.status === 409) {
            try {
                const reloaded = await getRequests();
                setRequests(reloaded);
                onRefreshPendingCount?.();
                if (err.status === 404) {
                    setError(
                        "La richiesta è stata modificata o annullata dal dipendente. L'elenco è stato aggiornato."
                    );
                    return;
                }
            } catch {
                // Keep original error message below if reload fails
            }
        }
        setError(err?.message || fallbackErrorMessage);
    };

    const handleApprove = async (requestId) => {
        if (!isResponsabile || busyRequestId !== null) return;

        setError("");
        setBusyRequestId(requestId);
        try {
            const { request: updated } = await approveRequest(requestId);
            setRequests((prev) =>
                (prev ?? []).map((req) => (req.id === updated.id ? updated : req))
            );
            onRefreshPendingCount?.();
        } catch (err) {
            await refreshRequestsAfterConflict("Errore durante l'approvazione.", err);
        } finally {
            setBusyRequestId(null);
        }
    };

    const handleReject = async (requestId) => {
        if (!isResponsabile || busyRequestId !== null) return;

        setError("");
        setBusyRequestId(requestId);
        try {
            const { request: updated } = await rejectRequest(requestId);
            setRequests((prev) =>
                (prev ?? []).map((req) => (req.id === updated.id ? updated : req))
            );
            onRefreshPendingCount?.();
        } catch (err) {
            await refreshRequestsAfterConflict("Errore durante il rifiuto.", err);
        } finally {
            setBusyRequestId(null);
        }
    };

    const handleCancel = async (requestId) => {
        if (busyRequestId !== null) return;

        setError("");
        setBusyRequestId(requestId);
        try {
            await cancelRequest(requestId);
            setRequests((prev) =>
                (prev ?? []).filter((req) => req.id !== requestId)
            );
            if (editingRequest?.id === requestId) {
                setEditingRequest(null);
            }
            onRefreshPendingCount?.();
        } catch (err) {
            setError(err?.message || "Errore durante l'annullamento.");
            throw err;
        } finally {
            setBusyRequestId(null);
        }
    };

    const handleEditSubmit = async (payload) => {
        if (!editingRequest) return;
        const previousId = editingRequest.id;
        const updated = await updateRequest(previousId, payload);
        setRequests((prev) => {
            const list = prev ?? [];
            if (updated.id === previousId) {
                return list.map((req) => (req.id === updated.id ? updated : req));
            }
            return [
                updated,
                ...list.filter((req) => req.id !== previousId && req.id !== updated.id),
            ];
        });
        onRefreshPendingCount?.();
        setEditingRequest(null);
    };

    const emptyMessageByFilter = {
        pending: "Nessuna richiesta in attesa al momento.",
        history: "Nessuna richiesta approvata o rifiutata nello storico.",
        mine: "Non hai ancora inviato richieste.",
        all: "Non ci sono richieste registrate.",
    };

    return (
        <main className="requests-page">
            <section className="wrap requests-card">
                <div className="requests-header">
                    <span className="badge">
                        {isResponsabile ? "Responsabili" : "Richieste team"}
                    </span>
                    <h1>Richieste</h1>
                    <p>
                        {isResponsabile
                            ? "Esamina, approva o rifiuta le richieste di assenza inviate dal team."
                            : "Consulta lo stato delle richieste di tutto il team. Puoi modificare o annullare le tue richieste ancora in attesa."}
                    </p>
                </div>

                <div className="requests-tabs" role="tablist" aria-label="Filtra richieste">
                    {FILTER_TABS.map((tab) => {
                        const isSelected = activeFilter === tab.id;
                        const count = counts[tab.id] ?? 0;

                        return (
                            <button
                                key={tab.id}
                                type="button"
                                role="tab"
                                aria-selected={isSelected}
                                className={`requests-tab ${isSelected ? "is-active" : ""}`}
                                onClick={() => setActiveFilter(tab.id)}
                            >
                                <span>{tab.label}</span>
                                <span className="requests-tab-count">{count}</span>
                            </button>
                        );
                    })}
                </div>

                <ErrorBanner message={error} onDismiss={() => setError("")} />

                {isLoading ? (
                    <div className="requests-placeholder">
                        <p>Caricamento richieste...</p>
                    </div>
                ) : filteredRequests.length === 0 ? (
                    <div className="requests-placeholder">
                        <p>{emptyMessageByFilter[activeFilter]}</p>
                    </div>
                ) : (
                    <ul className="requests-list">
                        {filteredRequests.map((req) => (
                            <Request
                                key={req.id}
                                request={req}
                                isOwner={req.userId === currentUserId}
                                isResponsabile={isResponsabile}
                                isBusy={busyRequestId === req.id}
                                onApprove={handleApprove}
                                onReject={handleReject}
                                onEdit={setEditingRequest}
                                onCancel={handleCancel}
                            />
                        ))}
                    </ul>
                )}

                <div className="requests-actions">
                    <button
                        type="button"
                        className="b"
                        onClick={() => onNavigate?.(DEFAULT_PAGE)}
                    >
                        Torna alla Dashboard
                    </button>
                </div>
            </section>

            {editingRequest && (
                <EventModal
                    key={`edit-request-${editingRequest.id}`}
                    mode="edit-request"
                    initialEvent={editingRequest}
                    canEdit
                    onClose={() => setEditingRequest(null)}
                    onSubmit={handleEditSubmit}
                    onDelete={handleCancel}
                />
            )}
        </main>
    );
}
