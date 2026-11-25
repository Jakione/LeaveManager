import { useId } from 'react';
import { EVENT_TYPE_OPTIONS } from '../../utils/calendarUtils';
import './EventTypeSelector.css';

export default function EventTypeSelector({
    value,
    onChange,
    disabled = false,
    label = 'Tipologia',
}) {
    const labelId = useId();

    return (
        <div className="event-type-selector">
            {label && (
                <span className="event-type-label" id={labelId}>
                    {label}
                </span>
            )}
            <div
                className="event-type-toggle"
                role="radiogroup"
                aria-labelledby={label ? labelId : undefined}
            >
                {EVENT_TYPE_OPTIONS.map((option) => {
                    const isActive = value === option.value;
                    return (
                        <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={isActive}
                            className={`event-type-option ${isActive ? 'is-active' : ''}`}
                            onClick={() => onChange(option.value)}
                            disabled={disabled}
                        >
                            <span
                                className={`event-type-swatch swatch-${option.value}`}
                                aria-hidden="true"
                            />
                            {option.label}
                        </button>
                    );
                })}
            </div>
        </div>
    );
}
