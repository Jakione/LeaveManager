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
    getUsers,
} from '../services/api';
import './LeaveManagerDashboard.css';

const DEFAULT_USER_COLOR = '#9b4d96';

export default function LeaveManagerDashboard({ currentUser }) {
    const [events, setEvents] = useState([]);
    const [users, setUsers] = useState([]);
    const [hiddenUserIds, setHiddenUserIds] = useState(() => new Set());
    const [modalState, setModalState] = useState(null);
    const [actionError, setActionError] = useState('');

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

    const openCreateModal = (startDate = new Date(), endDate = startDate) => {
        setActionError('');
        setModalState({ mode: 'create', startDate, endDate });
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
        try {
            await handleUpdateEvent(eventId, payload);
        } catch (error) {
            setActionError(error?.message || "Impossibile aggiornare l'evento.");
            throw error;
        }
    };

    const handleModalSubmit = async (payload) => {
        if (modalState?.mode === 'edit' && modalState.event) {
            await handleUpdateEvent(modalState.event.id, payload);
        } else {
            await handleCreateEvent(payload);
        }
        closeModal();
    };

    const handleModalDelete = async (eventId) => {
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

    const visibleCalendarEvents = useMemo(
        () => events.filter((event) => !hiddenUserIds.has(event.userId)),
        [events, hiddenUserIds]
    );

    const canEditModalEvent =
        modalState?.mode === 'edit'
            ? modalState.event?.userId === currentUser?.userId
            : true;

    return (
        <div className="dashboard-layout">
            <aside className="upcoming-column">
                <button
                    type="button"
                    className="b primary new-event-btn"
                    onClick={() => openCreateModal()}
                >
                    + Nuovo evento
                </button>
                <UpcomingEventsCard
                    events={visibleCalendarEvents}
                    getUserColor={getUserColor}
                />
                <LegendCard
                    users={users}
                    currentUserId={currentUser?.userId ?? null}
                    hiddenUserIds={hiddenUserIds}
                    getUserColor={getUserColor}
                    onToggleUser={handleToggleUserVisibility}
                />
            </aside>

            <main className="calendar-column">
                <ErrorBanner
                    message={actionError}
                    onDismiss={() => setActionError('')}
                />

                <CalendarCard
                    events={visibleCalendarEvents}
                    currentUserId={currentUser?.userId ?? null}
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
                    canEdit={canEditModalEvent}
                    onClose={closeModal}
                    onSubmit={handleModalSubmit}
                    onDelete={handleModalDelete}
                />
            )}
        </div>
    );
}
