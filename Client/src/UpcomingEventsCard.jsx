import { useState } from 'react'
import { addDays, isBefore } from "date-fns"
import "./UpcomingEventsCard.css"

export default function UpcomingEventsCard({ events }){
    
    const dayWidith = 7;
    const nextWeek = addDays(new Date, dayWidith);    
    const filtredEvents = events.filter((event) => isBefore(event.startDate, nextWeek));

    return (
        <div className="wrap">
            <h3>Upcoming Events</h3>
                <ul>
                    { filtredEvents
                    .map((event) => (
                        <li key={event.id}>
                            <h3>{event.user}</h3>
                            <p>{event.title}</p>
                        </li>
                    ))}
                </ul>
                
        </div>);
    


    //TODO fare il filtraggio e mostrare solo eventi per i successivi giorni
    //     dividere la barra laterare e mostrare la legenda
}