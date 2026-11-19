import { useState, useEffect } from 'react';
import CalendarHeader from './CalendarHeader';
import CalendarGrid from './CalendarGrid';

export default function LeaveManagerDashboard() {
    // State for the currently displayed month/year
    const [currentDate, setCurrentDate] = useState(new Date());
    
    // State to store events fetched from the Flask backend)
    const [events, setEvents] = useState([]);

    /*
    // Fetch events when the component mounts or currentDate changes (placeholder)
    useEffect(() => {
        // TODO: Implement Axios GET request to Flask here
        // axios.get('/api/events').then(...)
    }, [currentDate]);
    */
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
        <div className="wrap">
            <h1>LeaveManager - Calendar</h1>
             
            <CalendarHeader 
                currentDate={currentDate} 
                onPrev={handlePrevMonth} 
                onNext={handleNextMonth} 
            /> 

            <CalendarGrid currentDate={currentDate} /> 
        </div>
    );
}