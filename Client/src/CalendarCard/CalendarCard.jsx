import { useState } from 'react';
import CalendarHeader from './CalendarHeader';
import CalendarGrid from './CalendarGrid';

export default function CalendarCard({ currentDate, handlePrevMonth, handleNextMonth, events, users }){
    
    return (
            <div className="wrap">
                <h1>LeaveManager - Calendar</h1>
                 
                <CalendarHeader 
                    currentDate={currentDate} 
                    onPrev={handlePrevMonth} 
                    onNext={handleNextMonth} 
                /> 
    
                <CalendarGrid 
                    currentDate={currentDate} 
                    events={events} 
                    users={users}
                /> 
            </div>
        );


}