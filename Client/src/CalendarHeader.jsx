import { format } from 'date-fns';
import { it } from 'date-fns/locale';

export default function CalendarHeader({ currentDate, onPrev, onNext }) {
    
    const monthLabel = format(currentDate, 'MMMM yyyy', { locale: it })

    return (
        <div className="bar" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px' }}>
            
            <button className="b" aria-label="Precedente" onClick={onPrev}>
                &lsaquo; Precedente
            </button>
            
            <h2>{monthLabel}</h2>
            
            <button className="b" aria-label="Successivo" onClick={onNext}>
                Successivo &rsaquo;
            </button>
            
        </div>
    );
}
