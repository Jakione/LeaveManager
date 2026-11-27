import { addDays, isAfter, isBefore, startOfToday } from "date-fns";
import { formatDateRange } from "../../utils/calendarUtils";
import "./UpcomingEventsCard.css";

const UPCOMING_DAYS_WINDOW = 7;

export default function UpcomingEventsCard({
    events,
    getUserColor,
    onEventClick,
}) {
    const today = startOfToday();
    const nextWeek = addDays(today, UPCOMING_DAYS_WINDOW);
    const filteredEvents = events
        .filter(
            (event) =>
                isBefore(event.startDate, nextWeek) &&
                isAfter(event.endDate, today)
        )
        .sort((a, b) => {
            const dateDiff = a.startDate.getTime() - b.startDate.getTime();
            if (dateDiff !== 0) return dateDiff;
            return (a.startTime ?? "").localeCompare(b.startTime ?? "");
        });

    return (
        <div className="wrap upcoming-events-card">
            <h3>Eventi in arrivo</h3>
            {filteredEvents.length === 0 ? (
                <p className="upcoming-empty">Nessun evento nei prossimi {UPCOMING_DAYS_WINDOW} giorni.</p>
            ) : (
                <ul>
                    {filteredEvents.map((event) => {
                        const userColor = getUserColor?.(event.userId);
                        const scheduleLabel = formatDateRange(
                            event.startDate,
                            event.endDate,
                            event.startTime,
                            event.endTime
                        );

                        return (
                            <li key={event.id}>
                                <button
                                    type="button"
                                    className="upcoming-event-button"
                                    style={{ "--user-color": userColor }}
                                    onClick={() => onEventClick?.(event)}
                                >
                                    <span className="upcoming-event-title">{event.title}</span>
                                    {scheduleLabel && (
                                        <span className="upcoming-event-schedule">
                                            {scheduleLabel}
                                        </span>
                                    )}
                                    <span className="upcoming-event-user">{event.user}</span>
                                </button>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
