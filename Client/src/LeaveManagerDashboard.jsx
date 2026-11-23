import { useState, useEffect } from 'react';
import { parseISO } from "date-fns";
import CalendarCard from './CalendarCard/CalendarCard';
import UpcomingEventsCard from './UpcomingEventsCard';
import LegendCard from './LegendCard';
import './index.css';

export default function LeaveManagerDashboard() {
    // State to store events fetched from the Flask backend)
    const [events, setEvents] = useState([]);
    const [users, setUsers] = useState([]);

    useEffect(() => {
        const fetchEvents = async () => {
            try {
                const response = await fetch("http://localhost:8080/api/events", {credentials: "include"});

                if (!response.ok) {
                    throw new Error(`HTTP error! status in events fetch: ${response.status}`);
                }

                const data = await response.json();

                const parsedEvents = data.map((item) => ({
                    ...item,
                    startDate: parseISO(item.startDate),
                    endDate: parseISO(item.endDate),
                }));
                
                setEvents(parsedEvents);
            } catch (error) {
                console.error("Error fetching events from server:", error);
            }
        };

        fetchEvents();
    }, []);

    useEffect(() => {
        const fetchUsers = async () => {
            try {
                const response = await fetch("http://localhost:8080/api/users", {credentials: "include"});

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
    
    const [currentDate, setCurrentDate] = useState(new Date());
    
    const handlePrevMonth = () => { 
        setCurrentDate(prevDate => {
            const newDate = new Date(prevDate);
            newDate.setMonth(newDate.getMonth() - 1);
            return newDate;
        });
    };

    const handleNextMonth = () => {
        setCurrentDate(prevDate => {
            const newDate = new Date(prevDate);
            newDate.setMonth(newDate.getMonth() + 1);
            return newDate;
        });
    };

    return (
        <div className="dashboard-layout">
            <aside className="upcoming-column">
                <UpcomingEventsCard events={events} />
                <br></br>
                <LegendCard users={users}/>
            </aside>

            <main className="calendar-column">
                <CalendarCard
                    currentDate={currentDate}
                    handlePrevMonth={handlePrevMonth}
                    handleNextMonth={handleNextMonth}
                    events={events}
                    users={users}
                />
            </main>
        </div>
    );
}