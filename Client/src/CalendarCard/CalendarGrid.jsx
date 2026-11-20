import { 
    startOfMonth, 
    endOfMonth, 
    startOfWeek, 
    endOfWeek, 
    eachDayOfInterval, 
    isSameMonth, 
    format 
} from 'date-fns';
import { it } from 'date-fns/locale';
import CalendarEvent from './CalendarEvent';

export default function CalendarGrid ({ currentDate, events, users }){

    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(currentDate);
    
    const startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    const endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });

    const calendarDays = eachDayOfInterval({ start: startDate, end: endDate });

    return (
        <div className="grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))' }}>
            
            {['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map(day => (
                <div key={day} className="wd" style={{ textAlign: 'center', padding: '8px', fontWeight: 'bold' }}>
                    {day}
                </div>
            ))}

            {calendarDays.map((dayItem, index) => {
                const isCurrentMonth = isSameMonth(dayItem, currentDate);
                
                return (
                    <div 
                        key={index} 
                        className={`cell ${!isCurrentMonth ? 'out' : ''}`}
                        style={{ 
                            minHeight: '92px', 
                            padding: '4px', 
                            border: '1px solid #e2e1dc',
                            backgroundColor: isCurrentMonth ? '#fff' : '#f1f0ec',
                            color: isCurrentMonth ? 'inherit' : '#6b6b66'
                        }}
                    >
                        <span className="dn" style={{ fontSize: '12px' }}>
                            {format(dayItem, 'd')}
                        </span>
                        
                       <CalendarEvent 
                            date={dayItem} 
                            events={events}
                            users={users}
                        />
                    </div>
                );
            })}
        </div>
    );

}