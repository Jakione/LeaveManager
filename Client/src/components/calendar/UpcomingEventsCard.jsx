import { addDays, isBefore } from "date-fns";
import "./UpcomingEventsCard.css";

export default function UpcomingEventsCard({ events, getUserColor }) {
    const dayWidith = 7;
    const nextWeek = addDays(new Date(), dayWidith);
    const filtredEvents = events.filter((event) => isBefore(event.startDate, nextWeek));

    return (
        <div className="wrap upcoming-events-card">
            <h3>Eventi in arrivo</h3>
            <ul>
                {filtredEvents.map((event) => {
                    const userColor = getUserColor?.(event.userId);

                    return (
                        <li key={event.id} style={{ "--user-color": userColor }}>
                            <h3>{event.title}</h3>
                            <p>{event.user}</p>
                        </li>
                    );
                })}
            </ul>
        </div>
    );
}
