import { addDays, format, max, subDays } from 'date-fns';

const DEFAULT_EVENT_TYPE = 'ferie';

export const EVENT_TYPE_LABELS = {
    ferie: 'Ferie',
    permesso: 'Permesso',
    malattia: 'Malattia',
};

export const EVENT_TYPE_OPTIONS = Object.entries(EVENT_TYPE_LABELS).map(
    ([value, label]) => ({ value, label })
);

const VALID_EVENT_TYPES = new Set(Object.keys(EVENT_TYPE_LABELS));

export function getValidEventType(eventType) {
    return VALID_EVENT_TYPES.has(eventType) ? eventType : DEFAULT_EVENT_TYPE;
}

// Converte una Date o stringa ISO nel formato 'yyyy-MM-dd' richiesto dagli <input type="date">.
export function toInputDate(value) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return format(value, 'yyyy-MM-dd');
    }
    if (typeof value === 'string' && value.trim()) {
        return value.slice(0, 10);
    }
    return format(new Date(), 'yyyy-MM-dd');
}

// EventCalendar tratta la data `end` degli eventi giornalieri come esclusiva
// (mezzanotte del giorno successivo), mentre il backend salva date inclusive.
export function toExclusiveEndDate(startDate, inclusiveEndDate) {
    return addDays(inclusiveEndDate ?? startDate, 1);
}

// Riconverte la data `end` esclusiva di EventCalendar nella data di fine inclusiva,
// assicurandosi di non scendere mai prima della data di inizio.
export function toInclusiveEndDate(startDate, exclusiveEndDate) {
    if (!exclusiveEndDate) {
        return startDate;
    }
    return max([startDate, subDays(exclusiveEndDate, 1)]);
}

export function toCalendarEvent(event, { currentUserId, getUserColor }) {
    const isOwner = currentUserId != null && event.userId === currentUserId;
    const eventType = getValidEventType(event.eventType);

    return {
        id: String(event.id),
        title: event.title,
        start: event.startDate,
        end: toExclusiveEndDate(event.startDate, event.endDate),
        allDay: true,
        editable: isOwner,
        startEditable: isOwner,
        durationEditable: isOwner,
        backgroundColor: getUserColor(event.userId),
        textColor: '#ffffff',
        classNames: [`event-type-${eventType}`],
        extendedProps: {
            user: event.user,
            userId: event.userId,
            eventType,
            rawEvent: event,
        },
    };
}

export function buildUpdatedEventPayload(calendarEvent) {
    const rawEvent = calendarEvent.extendedProps?.rawEvent;
    const inclusiveEnd = toInclusiveEndDate(calendarEvent.start, calendarEvent.end);

    return {
        title: rawEvent?.title ?? calendarEvent.title,
        startDate: toInputDate(calendarEvent.start),
        endDate: toInputDate(inclusiveEnd),
        eventType: getValidEventType(
            rawEvent?.eventType ?? calendarEvent.extendedProps?.eventType
        ),
    };
}

export function formatEventTooltip(calendarEvent) {
    const userName = calendarEvent.extendedProps?.user;
    const eventType = getValidEventType(calendarEvent.extendedProps?.eventType);
    const typeLabel = EVENT_TYPE_LABELS[eventType];

    return userName
        ? `${userName} — ${calendarEvent.title} (${typeLabel})`
        : `${calendarEvent.title} (${typeLabel})`;
}
