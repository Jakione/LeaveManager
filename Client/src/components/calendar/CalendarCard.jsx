import { useEffect, useMemo, useRef } from 'react';
import { createCalendar, destroyCalendar, DayGrid, Interaction } from '@event-calendar/core';
import '@event-calendar/core/index.css';
import {
    buildUpdatedEventPayload,
    formatEventTooltip,
    toCalendarEvent,
    toInclusiveEndDate,
} from '../../utils/calendarUtils';
import './CalendarCard.css';

export default function CalendarCard({
    events,
    currentUserId = null,
    isResponsabile = false,
    requestsEnabled = false,
    getUserColor,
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

    const calendarEvents = useMemo(
        () =>
            events.map((event) =>
                toCalendarEvent(event, {
                    currentUserId,
                    isResponsabile,
                    requestsEnabled,
                    getUserColor,
                })
            ),
        [events, currentUserId, isResponsabile, requestsEnabled, getUserColor]
    );

    useEffect(() => {
        if (!calendarContainerRef.current) {
            return undefined;
        }

        const handleRangeMutation = async (info) => {
            const handler = callbacksRef.current.onEventChange;
            if (!handler) {
                return;
            }

            const payload = buildUpdatedEventPayload(info.event);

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
                el.title = formatEventTooltip(event);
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
