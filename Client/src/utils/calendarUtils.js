import {
    addDays,
    addHours,
    format,
    max,
    parseISO,
    startOfToday,
    subDays,
    subMinutes,
} from 'date-fns';
import { it } from 'date-fns/locale';

const DEFAULT_EVENT_TYPE = 'ferie';
const TIME_HH_MM_RE = /^([01]\d|2[0-3]):([0-5]\d)/;

export const EVENT_TYPE_LABELS = {
    ferie: 'Ferie',
    permesso: 'Permesso',
    malattia: 'Malattia',
};

export const EVENT_TYPE_OPTIONS = Object.entries(EVENT_TYPE_LABELS).map(
    ([value, label]) => ({ value, label })
);

const VALID_EVENT_TYPES = new Set(Object.keys(EVENT_TYPE_LABELS));

/** Returns a valid event type key, falling back to `'ferie'` if unrecognized. */
export function getValidEventType(eventType) {
    return VALID_EVENT_TYPES.has(eventType) ? eventType : DEFAULT_EVENT_TYPE;
}

/** Normalizes a raw time string to `'HH:mm'` format, or returns `null` if invalid. */
export function normalizeTimeString(value) {
    if (typeof value !== 'string') {
        return null;
    }
    const match = value.trim().match(TIME_HH_MM_RE);
    return match ? `${match[1]}:${match[2]}` : null;
}

/** Checks whether both `startTime` and `endTime` are valid `'HH:mm'` strings. */
export function hasEventTimeRange(startTime, endTime) {
    return Boolean(normalizeTimeString(startTime) && normalizeTimeString(endTime));
}

/** Converts a `Date` or ISO string into the `'yyyy-MM-dd'` format expected by `<input type="date">`. */
export function toInputDate(value) {
    if (value instanceof Date && !Number.isNaN(value.getTime())) {
        return format(value, 'yyyy-MM-dd');
    }
    if (typeof value === 'string' && value.trim()) {
        return value.slice(0, 10);
    }
    return format(new Date(), 'yyyy-MM-dd');
}

/** Checks whether a `Date` or `'yyyy-MM-dd'` string is strictly earlier than today. */
export function isPastDate(value) {
    if (!value) {
        return false;
    }
    const todayStr = format(startOfToday(), 'yyyy-MM-dd');
    return toInputDate(value) < todayStr;
}

/** Combines a `Date` (or `'yyyy-MM-dd'` string) and an `'HH:mm'` time string into a local `Date`. */
export function combineDateAndTime(dateValue, timeValue) {
    const dateStr = toInputDate(dateValue);
    const normalizedTime = normalizeTimeString(timeValue) ?? '00:00';
    const [year, month, day] = dateStr.split('-').map(Number);
    const [hours, minutes] = normalizedTime.split(':').map(Number);
    return new Date(year, month - 1, day, hours, minutes, 0, 0);
}

/** Extracts inclusive dates and `'HH:mm'` times from a TimeGrid range, clamping next-day `00:00` (`24:00`) to `23:59`. */
export function extractTimedRange(start, end) {
    const safeStart = start instanceof Date ? start : new Date();
    let safeEnd = end instanceof Date && end > safeStart ? end : addHours(safeStart, 1);

    if (
        format(safeEnd, 'HH:mm') === '00:00' &&
        toInputDate(safeEnd) > toInputDate(safeStart)
    ) {
        safeEnd = subMinutes(safeEnd, 1);
    }

    return {
        startDate: safeStart,
        endDate: safeEnd,
        startTime: format(safeStart, 'HH:mm'),
        endTime: format(safeEnd, 'HH:mm'),
    };
}

/** Converts an inclusive backend end date into the exclusive next-day end date required by EventCalendar for all-day events. */
export function toExclusiveEndDate(startDate, inclusiveEndDate) {
    return addDays(inclusiveEndDate ?? startDate, 1);
}

/** Converts an exclusive EventCalendar all-day end date back into an inclusive end date, never earlier than `startDate`. */
export function toInclusiveEndDate(startDate, exclusiveEndDate) {
    if (!exclusiveEndDate) {
        return startDate;
    }
    return max([startDate, subDays(exclusiveEndDate, 1)]);
}

/** Maps a domain event object into an EventCalendar event input with permissions, colors, and timed/all-day bounds. */
export function toCalendarEvent(
    event,
    {
        currentUserId,
        isResponsabile = false,
        requestsEnabled = false,
        getUserColor,
    }
) {
    const isOwner = currentUserId != null && event.userId === currentUserId;
    const isEditableOnGrid = isResponsabile || (!requestsEnabled && isOwner);
    const eventType = getValidEventType(event.eventType);
    const startTime = normalizeTimeString(event.startTime);
    const endTime = normalizeTimeString(event.endTime);
    const isTimed = Boolean(startTime && endTime);

    const start = isTimed
        ? combineDateAndTime(event.startDate, startTime)
        : event.startDate;
    const end = isTimed
        ? combineDateAndTime(event.endDate ?? event.startDate, endTime)
        : toExclusiveEndDate(event.startDate, event.endDate);

    const classNames = [`event-type-${eventType}`];
    if (isTimed) {
        classNames.push('is-timed-event');
    }

    return {
        id: String(event.id),
        title: event.title,
        start,
        end,
        allDay: !isTimed,
        editable: isEditableOnGrid,
        startEditable: isEditableOnGrid,
        durationEditable: isEditableOnGrid,
        backgroundColor: getUserColor(event.userId),
        textColor: '#ffffff',
        classNames,
        extendedProps: {
            user: event.user,
            userId: event.userId,
            eventType,
            startTime,
            endTime,
            rawEvent: event,
        },
    };
}

/** Formats a date range (and optional `'HH:mm'` start/end times) as a localized human-readable label. */
export function formatDateRange(startDate, endDate, startTime = null, endTime = null) {
    if (!(startDate instanceof Date) || Number.isNaN(startDate.getTime())) {
        return '';
    }

    const normStart = normalizeTimeString(startTime);
    const normEnd = normalizeTimeString(endTime);
    const isTimed = Boolean(normStart && normEnd);

    const startLabel = format(startDate, 'dd MMM yyyy', { locale: it });
    const isSameDay =
        !(endDate instanceof Date) ||
        Number.isNaN(endDate.getTime()) ||
        toInputDate(startDate) === toInputDate(endDate);

    if (isSameDay) {
        return isTimed
            ? `${startLabel} · ${normStart} – ${normEnd}`
            : startLabel;
    }

    const endLabel = format(endDate, 'dd MMM yyyy', { locale: it });
    return isTimed
        ? `${startLabel}, ${normStart} → ${endLabel}, ${normEnd}`
        : `${startLabel} → ${endLabel}`;
}

/** Formats an ISO timestamp string into a localized date and time string (`dd MMM yyyy, HH:mm`). */
export function formatIsoTimestamp(isoString) {
    if (typeof isoString !== 'string' || !isoString.trim()) {
        return '';
    }

    const parsed = parseISO(isoString);
    if (Number.isNaN(parsed.getTime())) {
        return '';
    }

    return format(parsed, 'dd MMM yyyy, HH:mm', { locale: it });
}

/** Builds an API update payload from a dragged or resized EventCalendar event. */
export function buildUpdatedEventPayload(calendarEvent) {
    const rawEvent = calendarEvent.extendedProps?.rawEvent;
    const eventType = getValidEventType(
        rawEvent?.eventType ?? calendarEvent.extendedProps?.eventType
    );
    const title = rawEvent?.title ?? calendarEvent.title;

    if (!calendarEvent.allDay) {
        const timed = extractTimedRange(calendarEvent.start, calendarEvent.end);
        return {
            title,
            startDate: toInputDate(timed.startDate),
            endDate: toInputDate(timed.endDate),
            startTime: timed.startTime,
            endTime: timed.endTime,
            eventType,
        };
    }

    const inclusiveEnd = toInclusiveEndDate(calendarEvent.start, calendarEvent.end);

    return {
        title,
        startDate: toInputDate(calendarEvent.start),
        endDate: toInputDate(inclusiveEnd),
        startTime: null,
        endTime: null,
        eventType,
    };
}

/** Builds the hover tooltip string for an EventCalendar event, including owner, type, and optional time range. */
export function formatEventTooltip(calendarEvent) {
    if (calendarEvent.extendedProps?.source === 'google') {
        return `${calendarEvent.title} (Google Calendar)`;
    }

    const userName = calendarEvent.extendedProps?.user;
    const eventType = getValidEventType(calendarEvent.extendedProps?.eventType);
    const typeLabel = EVENT_TYPE_LABELS[eventType];
    const startTime = normalizeTimeString(calendarEvent.extendedProps?.startTime);
    const endTime = normalizeTimeString(calendarEvent.extendedProps?.endTime);
    const metaLabel =
        startTime && endTime ? `${typeLabel} · ${startTime}–${endTime}` : typeLabel;

    return userName
        ? `${userName} — ${calendarEvent.title} (${metaLabel})`
        : `${calendarEvent.title} (${metaLabel})`;
}
