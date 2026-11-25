import { useEffect, useMemo, useRef } from 'react';
import { addDays, format, subDays } from 'date-fns';
import { createCalendar, destroyCalendar, DayGrid, Interaction } from '@event-calendar/core';
import '@event-calendar/core/index.css';
import './CalendarCard.css';

const DEFAULT_USER_COLOR = '#9b4d96';

function toInclusiveEndDate(start, exclusiveEnd) {
    if (!exclusiveEnd) {
        return start;
    }
    const candidate = subDays(exclusiveEnd, 1);
    return candidate < start ? start : candidate;
}

export default function CalendarCard({
    events,
    users,
    currentUserId = null,
    onEventClick,
    onDateSelect,
    onEventChange,
}) {
    const calendarContainerRef = useRef(null);
    const calendarInstanceRef = useRef(null);
    const callbacksRef = useRef({ onEventClick, onDateSelect, onEventChange });

    useEffect(() => {
        callbacksRef.current = { onEventClick, onDateSelect, onEventChange };
    }, [onEventClick, onDateSelect, onEventChange]);

    const calendarEvents = useMemo(() => {
        const userColorMap = new Map(
            users.map((user) => [user.userId, user.color ?? DEFAULT_USER_COLOR])
        );

        return events.map((event) => {
            const backgroundColor = userColorMap.get(event.userId) ?? DEFAULT_USER_COLOR;
            const inclusiveEnd = event.endDate ?? event.startDate;
            const isOwner = currentUserId != null && event.userId === currentUserId;

            return {
                id: String(event.id),
                title: event.title,
                start: event.startDate,
                // EventCalendar treats all-day `end` as exclusive (midnight of the next day),
                // while the backend stores inclusive start_date / end_date values.
                end: addDays(inclusiveEnd, 1),
                allDay: true,
                editable: isOwner,
                startEditable: isOwner,
                durationEditable: isOwner,
                backgroundColor,
                textColor: '#ffffff',
                extendedProps: {
                    user: event.user,
                    userId: event.userId,
                    rawEvent: event,
                },
            };
        });
    }, [events, users, currentUserId]);

    useEffect(() => {
        if (!calendarContainerRef.current) {
            return undefined;
        }

        const handleRangeMutation = async (info) => {
            const handler = callbacksRef.current.onEventChange;
            if (!handler) {
                return;
            }

            const rawEvent = info.event.extendedProps?.rawEvent;
            const inclusiveEnd = toInclusiveEndDate(info.event.start, info.event.end);
            const payload = {
                title: rawEvent?.title ?? info.event.title,
                startDate: format(info.event.start, 'yyyy-MM-dd'),
                endDate: format(inclusiveEnd, 'yyyy-MM-dd'),
            };

            try {
                await handler(Number(info.event.id), payload);
            } catch {
                info.revert();
            }
        };

        const ec = createCalendar(calendarContainerRef.current, [DayGrid, Interaction], {
            view: 'dayGridMonth',
            locale: 'it-IT',
            firstDay: 1,
            editable: true,
            eventResizableFromStart: true,
            selectable: true,
            selectBackgroundColor: 'rgba(155, 77, 150, 0.35)',
            headerToolbar: {
                start: 'title',
                center: '',
                end: 'today prev,next',
            },
            buttonText: {
                today: 'Oggi',
                prev: 'Mese precedente',
                next: 'Mese successivo',
                close: 'Chiudi',
            },
            titleFormat: {
                month: 'long',
                year: 'numeric',
            },
            dayHeaderFormat: {
                weekday: 'short',
            },
            dayMaxEvents: true,
            moreLinkContent: ({ num }) => `+${num} altri`,
            events: [],
            eventDidMount: ({ el, event }) => {
                const userName = event.extendedProps?.user;
                el.title = userName ? `${userName} — ${event.title}` : event.title;
            },
            eventClick: (info) => {
                const rawEvent = info.event.extendedProps?.rawEvent;
                if (rawEvent) {
                    callbacksRef.current.onEventClick?.(rawEvent);
                }
            },
            dateClick: (info) => {
                callbacksRef.current.onDateSelect?.(info.date, info.date);
            },
            select: (info) => {
                const inclusiveEnd = toInclusiveEndDate(info.start, info.end);
                callbacksRef.current.onDateSelect?.(info.start, inclusiveEnd);
                calendarInstanceRef.current?.unselect();
            },
            eventDrop: handleRangeMutation,
            eventResize: handleRangeMutation,
        });

        calendarInstanceRef.current = ec;

        return () => {
            if (calendarInstanceRef.current) {
                destroyCalendar(calendarInstanceRef.current);
                calendarInstanceRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        if (calendarInstanceRef.current) {
            calendarInstanceRef.current.setOption('events', calendarEvents);
        }
    }, [calendarEvents]);

    return (
        <div className="wrap calendar-card">
            <h1>Calendario</h1>
            <div className="calendar-host ec-dark" ref={calendarContainerRef} />
        </div>
    );
}
