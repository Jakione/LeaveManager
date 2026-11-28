import { useState, useEffect, useMemo, useCallback } from 'react';
import CalendarCard from '../components/calendar/CalendarCard';
import UpcomingEventsCard from '../components/calendar/UpcomingEventsCard';
import LegendCard from '../components/calendar/LegendCard';
import EventModal from '../components/calendar/EventModal';
import ErrorBanner from '../components/ui/ErrorBanner';
import {
    getEvents,
    createEvent,
    updateEvent,
    deleteEvent,
    createRequest,
    getUsers,
} from '../services/api';
import './LeaveManagerDashboard.css';

const DEFAULT_USER_COLOR = '#9b4d96';
const SHOW_GOOGLE_EVENTS_STORAGE_KEY = 'leavemanager_show_google_events';

function readInitialShowGoogleEvents() {
    try {
        const stored = window.localStorage.getItem(SHOW_GOOGLE_EVENTS_STORAGE_KEY);
        return stored === null ? true : stored === 'true';
    } catch {
        return true;
    }
}

export default function LeaveManagerDashboard({
    currentUser,
    isResponsabile = false,
    requestsEnabled = true,
    onRefreshPendingCount,
    onNavigate,
}) {
    const [events, setEvents] = useState([]);
    const [users, setUsers] = useState([]);
    const [hiddenUserIds, setHiddenUserIds] = useState(() => new Set());
    const [showGoogleEvents, setShowGoogleEvents] = useState(readInitialShowGoogleEvents);
    const [modalState, setModalState] = useState(null);
    const [actionError, setActionError] = useState('');
    const [feedbackMessage, setFeedbackMessage] = useState('');
    const usesRequestFlow = !isResponsabile && Boolean(requestsEnabled);
    const googleConnected = Boolean(currentUser?.googleConnected);

    useEffect(() => {
        getEvents()
            .then(setEvents)
            .catch((error) => console.error("Error fetching events from server:", error));

        getUsers()
            .then(setUsers)
            .catch((error) => console.error("Error fetching users from server:", error));
    }, []);

    const userColorMap = useMemo(
        () => new Map(users.map((user) => [user.userId, user.color ?? DEFAULT_USER_COLOR])),
        [users]
    );

    const getUserColor = useCallback(
        (userId) => userColorMap.get(userId) ?? DEFAULT_USER_COLOR,
        [userColorMap]
    );

    const openCreateModal = (
        startDate = new Date(),
        endDate = startDate,
        startTime = null,
        endTime = null
    ) => {
        setActionError('');
        setModalState({ mode: 'create', startDate, endDate, startTime, endTime });
    };

    const openEditModal = (event) => {
        setActionError('');
        setModalState({ mode: 'edit', event });
    };

    const closeModal = () => {
        setModalState(null);
    };

    const handleCreateEvent = async (payload) => {
        const createdEvent = await createEvent(payload);
        setEvents((prevEvents) => [...prevEvents, createdEvent]);
        setHiddenUserIds((prev) => {
            if (!prev.has(createdEvent.userId)) {
                return prev;
            }
            const next = new Set(prev);
            next.delete(createdEvent.userId);
            return next;
        });
        return createdEvent;
    };

    const handleUpdateEvent = async (eventId, payload) => {
        const updatedEvent = await updateEvent(eventId, payload);
        setEvents((prevEvents) =>
            prevEvents.map((event) => (event.id === updatedEvent.id ? updatedEvent : event))
        );
        return updatedEvent;
    };

    const handleDeleteEvent = async (eventId) => {
        await deleteEvent(eventId);
        setEvents((prevEvents) => prevEvents.filter((event) => event.id !== eventId));
    };

    const handleCalendarEventChange = async (eventId, payload) => {
        setActionError('');
        setFeedbackMessage('');
        try {
            await handleUpdateEvent(eventId, payload);
        } catch (error) {
            setActionError(error?.message || "Impossibile aggiornare l'evento.");
            throw error;
        }
    };

    const handleModalSubmit = async (payload) => {
        setFeedbackMessage('');

        if (usesRequestFlow) {
            if (modalState?.mode === 'edit' && modalState.event) {
                await createRequest({
                    ...payload,
                    requestType: 'update',
                    eventId: modalState.event.id,
                });
                setFeedbackMessage(
                    'Richiesta di modifica inviata! Verrà applicata dopo la revisione di un Responsabile.'
                );
            } else {
                await createRequest({
                    ...payload,
                    requestType: 'create',
                });
                setFeedbackMessage(
                    'Richiesta inviata! Comparirà sul calendario non appena verrà approvata.'
                );
            }
            onRefreshPendingCount?.();
            closeModal();
            return;
        }

        if (modalState?.mode === 'edit' && modalState.event) {
            await handleUpdateEvent(modalState.event.id, payload);
        } else {
            await handleCreateEvent(payload);
        }
        closeModal();
    };

    const handleModalDelete = async (eventId) => {
        setFeedbackMessage('');

        if (usesRequestFlow) {
            await createRequest({
                requestType: 'delete',
                eventId,
            });
            setFeedbackMessage(
                "Richiesta di eliminazione inviata! L'evento verrà rimosso dopo l'approvazione."
            );
            onRefreshPendingCount?.();
            closeModal();
            return;
        }

        await handleDeleteEvent(eventId);
        closeModal();
    };

    const handleToggleUserVisibility = (userId) => {
        setHiddenUserIds((prev) => {
            const next = new Set(prev);
            if (next.has(userId)) {
                next.delete(userId);
            } else {
                next.add(userId);
            }
            return next;
        });
    };

    const handleToggleGoogleEvents = useCallback(() => {
        setShowGoogleEvents((prev) => {
            const next = !prev;
            try {
                window.localStorage.setItem(
                    SHOW_GOOGLE_EVENTS_STORAGE_KEY,
                    String(next)
                );
            } catch {
                // Ignore localStorage write errors (e.g. private browsing)
            }
            return next;
        });
    }, []);

    const visibleCalendarEvents = useMemo(
        () => events.filter((event) => !hiddenUserIds.has(event.userId)),
        [events, hiddenUserIds]
    );

    const canEditModalEvent =
        modalState?.mode === 'edit'
            ? isResponsabile || modalState.event?.userId === currentUser?.userId
            : true;

    const readOnlyModalNotice = usesRequestFlow
        ? 'Puoi inviare richieste di modifica o rimozione solo per i tuoi eventi.'
        : 'Puoi modificare o eliminare solo i tuoi eventi.';

    return (
        <div className="dashboard-layout">
            <aside className="upcoming-column">
                <button
                    type="button"
                    className="b primary new-event-btn"
                    onClick={() => openCreateModal()}
                >
                    {usesRequestFlow ? '+ Nuova richiesta' : '+ Nuovo evento'}
                </button>
                <UpcomingEventsCard
                    events={visibleCalendarEvents}
                    getUserColor={getUserColor}
                    currentUserId={currentUser?.userId ?? null}
                    isResponsabile={isResponsabile}
                    requestsEnabled={requestsEnabled}
                    onEventClick={openEditModal}
                    onEventChange={handleCalendarEventChange}

                />
                <LegendCard
                    users={users}
                    currentUserId={currentUser?.userId ?? null}
                    hiddenUserIds={hiddenUserIds}
                    getUserColor={getUserColor}
                    onToggleUser={handleToggleUserVisibility}
                    googleConnected={googleConnected}
                    showGoogleEvents={showGoogleEvents}
                    onToggleGoogleEvents={handleToggleGoogleEvents}
                />
            </aside>

            <main className="calendar-column">
                <ErrorBanner
                    message={actionError}
                    onDismiss={() => setActionError('')}
                />

                {feedbackMessage && (
                    <div className="dashboard-feedback-banner" role="status">
                        <span>{feedbackMessage}</span>
                        <div className="dashboard-feedback-actions">
                            {requestsEnabled && (
                                <button
                                    type="button"
                                    className="dashboard-feedback-link"
                                    onClick={() => onNavigate?.('requests')}
                                >
                                    Vai a Richieste
                                </button>
                            )}
                            <button
                                type="button"
                                className="dashboard-feedback-dismiss"
                                aria-label="Chiudi notifica"
                                onClick={() => setFeedbackMessage('')}
                            >
                                &times;
                            </button>
                        </div>
                    </div>
                )}

                <CalendarCard
                    events={visibleCalendarEvents}
                    currentUserId={currentUser?.userId ?? null}
                    isResponsabile={isResponsabile}
                    requestsEnabled={requestsEnabled}
                    googleConnected={googleConnected}
                    showGoogleEvents={showGoogleEvents}
                    getUserColor={getUserColor}
                    onEventClick={openEditModal}
                    onDateSelect={openCreateModal}
                    onEventChange={handleCalendarEventChange}
                />
            </main>

            {modalState && (
                <EventModal
                    key={modalState.mode === 'edit' ? `edit-${modalState.event.id}` : 'create'}
                    mode={modalState.mode}
                    initialEvent={modalState.event ?? null}
                    initialStartDate={modalState.startDate ?? null}
                    initialEndDate={modalState.endDate ?? null}
                    initialStartTime={modalState.startTime ?? null}
                    initialEndTime={modalState.endTime ?? null}
                    canEdit={canEditModalEvent}
                    isResponsabile={isResponsabile}
                    users={users}
                    currentUser={currentUser}
                    isRequestFlow={usesRequestFlow}
                    readOnlyNotice={readOnlyModalNotice}
                    onClose={closeModal}
                    onSubmit={handleModalSubmit}
                    onDelete={handleModalDelete}
                />
            )}
        </div>
    );
}
