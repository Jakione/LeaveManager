import { useState, useEffect, useMemo } from 'react';
import { parseISO } from "date-fns";
import CalendarCard from './CalendarCard';
import UpcomingEventsCard from './UpcomingEventsCard';
import LegendCard from './LegendCard';
import EventModal from './EventModal';
import './index.css';

const API_BASE_URL = "http://localhost:8080";

function parseServerEvent(item) {
    return {
        ...item,
        startDate: parseISO(item.startDate),
        endDate: parseISO(item.endDate),
    };
}

export default function LeaveManagerDashboard({ currentUser }) {
    const [events, setEvents] = useState([]);
    const [users, setUsers] = useState([]);
    const [hiddenUserIds, setHiddenUserIds] = useState(() => new Set());
    const [modalState, setModalState] = useState(null);
    const [actionError, setActionError] = useState('');

    useEffect(() => {
        const fetchEvents = async () => {
            try {
                const response = await fetch(`${API_BASE_URL}/api/events`, { credentials: "include" });

                if (!response.ok) {
                    throw new Error(`HTTP error! status in events fetch: ${response.status}`);
                }

                const data = await response.json();
                setEvents(data.map(parseServerEvent));
            } catch (error) {
                console.error("Error fetching events from server:", error);
            }
        };

        fetchEvents();
    }, []);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const response = await fetch(`${API_BASE_URL}/api/users`, { credentials: "include" });

                if (!response.ok) {
                    throw new Error(`HTTP error! status in user fetch: ${response.status}`);
                }

                const data = await response.json();
                setUsers(data);
            } catch (error) {
                console.error("Error fetching users from server:", error);
            }
        };

        fetchUsers();
    }, []);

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
        const response = await fetch(`${API_BASE_URL}/api/events`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(payload),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.error || `Errore creazione evento (${response.status})`);
        }

        const createdEvent = parseServerEvent(data);
        setEvents((prevEvents) => [...prevEvents, createdEvent]);
        return createdEvent;
    };

    const handleUpdateEvent = async (eventId, payload) => {
        const response = await fetch(`${API_BASE_URL}/api/events/${eventId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(payload),
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.error || `Errore modifica evento (${response.status})`);
        }

        const updatedEvent = parseServerEvent(data);
        setEvents((prevEvents) =>
            prevEvents.map((event) => (event.id === updatedEvent.id ? updatedEvent : event))
        );
        return updatedEvent;
    };

    const handleDeleteEvent = async (eventId) => {
        const response = await fetch(`${API_BASE_URL}/api/events/${eventId}`, {
            method: "DELETE",
            credentials: "include",
        });

        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
            throw new Error(data.error || `Errore eliminazione evento (${response.status})`);
        }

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
                    className="b primary"
                    style={{ width: '100%', marginBottom: '16px', padding: '11px 16px' }}
                    onClick={() => openCreateModal()}
                >
                    + Nuovo evento
                </button>
                <UpcomingEventsCard events={visibleCalendarEvents} users={users} />
                <br />
                <LegendCard
                    users={users}
                    currentUserId={currentUser?.userId ?? null}
                    hiddenUserIds={hiddenUserIds}
                    onToggleUser={handleToggleUserVisibility}
                />
            </aside>

            <main className="calendar-column">
                {actionError && (
                    <div
                        className="event-modal-error"
                        role="alert"
                        style={{
                            marginBottom: '12px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: '12px',
                        }}
                    >
                        <span>{actionError}</span>
                        <button
                            type="button"
                            className="b"
                            style={{ padding: '4px 10px', fontSize: '0.8rem' }}
                            onClick={() => setActionError('')}
                        >
                            Chiudi
                        </button>
                    </div>
                )}

                <CalendarCard
                    events={visibleCalendarEvents}
                    users={users}
                    currentUserId={currentUser?.userId ?? null}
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
