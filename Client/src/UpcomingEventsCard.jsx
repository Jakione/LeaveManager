import { addDays, isBefore } from "date-fns";
import "./UpcomingEventsCard.css";

const DEFAULT_USER_COLOR = "#9b4d96";

export default function UpcomingEventsCard({ events, users = [] }) {
    const dayWidith = 7;
    const nextWeek = addDays(new Date(), dayWidith);
    const filtredEvents = events.filter((event) => isBefore(event.startDate, nextWeek));

    const userColorMap = new Map(
        users.map((user) => [user.userId, user.color ?? DEFAULT_USER_COLOR])
    );

    return (
        <div className="wrap">
            <h3>Eventi in arrivo</h3>
            <ul>
                {filtredEvents.map((event) => {
                    const userColor = userColorMap.get(event.userId) ?? DEFAULT_USER_COLOR;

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