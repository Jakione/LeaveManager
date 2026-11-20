import { isWithinInterval } from "date-fns"
import "./CalendarEvent.css"

export default function CalendarEvent({ date, events, users }){


    const currentDateEvents = events.filter((event) => isWithinInterval(date, {
                                                                "start": event["startDate"],
                                                                "end": event["endDate"]}));

    return (
        <div>
            {currentDateEvents.map((event) => {
                const eventUser = users.find((user) => event.userId === user.userId);
                const badgeColor = eventUser?.color ?? "#9b4d96";
                return(
                <p key={event.id} className="eventBadge" style={{ '--user-color': badgeColor }}>
                    {event.title}
                </p>)
            })}
        
        </div>)
}   