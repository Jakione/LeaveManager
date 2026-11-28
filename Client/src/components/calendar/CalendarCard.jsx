import { useEffect, useMemo, useRef } from 'react';
import {
    createCalendar,
    destroyCalendar,
    DayGrid,
    Interaction,
    TimeGrid,
} from '@event-calendar/core';
import '@event-calendar/core/index.css';
import { getGoogleCalendarEvents } from '../../services/api';
import {
    buildUpdatedEventPayload,
    extractTimedRange,
    formatEventTooltip,
    toCalendarEvent,
    toInclusiveEndDate,
} from '../../utils/calendarUtils';
import './CalendarCard.css';

const MONTH_VIEW = 'dayGridMonth';
const HOURLY_VIEW = 'timeGridDay';

const BASE_BUTTON_TEXT = {
    today: 'Oggi',
    close: 'Chiudi',
};

function getButtonTextForView(view) {
    const isHourly = view === HOURLY_VIEW;
    return {
        ...BASE_BUTTON_TEXT,
        prev: isHourly ? 'Giorno precedente' : 'Mese precedente',
        next: isHourly ? 'Giorno successivo' : 'Mese successivo',
    };
}

export default function CalendarCard({
    events,
    currentUserId = null,
    isResponsabile = false,
    requestsEnabled = false,
    googleConnected = false,
    showGoogleEvents = true,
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

    const shouldLoadGoogleEvents = Boolean(googleConnected && showGoogleEvents);
    const calendarEventsRef = useRef(calendarEvents);
    const shouldLoadGoogleRef = useRef(shouldLoadGoogleEvents);
    const googleRangeCacheRef = useRef({ key: '', promise: null });
    const didMountRef = useRef(false);

    useEffect(() => {
        if (!calendarContainerRef.current) {
            return undefined;
        }

        const openCreateForSelection = (start, end, allDay) => {
            if (allDay) {
                const inclusiveEnd = toInclusiveEndDate(start, end);
                callbacksRef.current.onDateSelect?.(start, inclusiveEnd, null, null);
                return;
            }

            const timed = extractTimedRange(start, end);
            callbacksRef.current.onDateSelect?.(
                timed.startDate,
                timed.endDate,
                timed.startTime,
                timed.endTime
            );
        };

        const handleRangeMutation = async (info) => {
            if (info.event.extendedProps?.source === 'google') {
                info.revert();
                return;
            }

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

        const buildToggleViewButton = (activeView) => ({
            toggleView: {
                text: activeView === HOURLY_VIEW ? 'Vista mensile' : 'Vista giornaliera',
                click: () => {
                    const currentView = calendarInstanceRef.current?.getOption('view');
                    const nextView = currentView === HOURLY_VIEW ? MONTH_VIEW : HOURLY_VIEW;
                    switchView(nextView);
                },
            },
        });

        const switchView = (nextView, targetDate) => {
            const instance = calendarInstanceRef.current;
            if (!instance) {
                return;
            }

            if (targetDate) {
                instance.setOption('date', targetDate);
            }
            instance.setOption('view', nextView);
            instance.setOption('buttonText', getButtonTextForView(nextView));
            instance.setOption('customButtons', buildToggleViewButton(nextView));
        };

        const ec = createCalendar(
            calendarContainerRef.current,
            [DayGrid, TimeGrid, Interaction],
            {
                view: MONTH_VIEW,
                locale: 'it-IT',
                firstDay: 1,
                editable: true,
                eventResizableFromStart: true,
                selectable: true,
                displayEventEnd: true,
                nowIndicator: true,
                allDayContent: 'Tutto il gg',
                scrollTime: '08:00:00',
                eventTimeFormat: {
                    hour: '2-digit',
                    minute: '2-digit',
                },
                slotLabelFormat: {
                    hour: '2-digit',
                    minute: '2-digit',
                },
                selectBackgroundColor: 'rgba(155, 77, 150, 0.35)',
                headerToolbar: {
                    start: 'title',
                    center: '',
                    end: 'toggleView today prev,next',
                },
                buttonText: getButtonTextForView(MONTH_VIEW),
                customButtons: buildToggleViewButton(MONTH_VIEW),
                views: {
                    [MONTH_VIEW]: {
                        titleFormat: {
                            month: 'long',
                            year: 'numeric',
                        },
                        dayHeaderFormat: {
                            weekday: 'short',
                        },
                    },
                    [HOURLY_VIEW]: {
                        titleFormat: {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'long',
                            year: 'numeric',
                        },
                        dayHeaderFormat: {
                            weekday: 'long',
                            day: 'numeric',
                            month: 'short',
                        },
                    },
                },
                dayMaxEvents: true,
                moreLinkContent: ({ num }) => `+${num} altri`,
                eventSources: [
                    {
                        events: (_fetchInfo, successCallback) => {
                            successCallback(calendarEventsRef.current);
                        },
                    },
                    {
                        events: (fetchInfo, successCallback, failureCallback) => {
                            if (!shouldLoadGoogleRef.current) {
                                successCallback([]);
                                return;
                            }

                            const rangeKey = `${fetchInfo.startStr}|${fetchInfo.endStr}`;
                            if (
                                googleRangeCacheRef.current.key !== rangeKey ||
                                !googleRangeCacheRef.current.promise
                            ) {
                                googleRangeCacheRef.current = {
                                    key: rangeKey,
                                    promise: getGoogleCalendarEvents(
                                        fetchInfo.startStr,
                                        fetchInfo.endStr
                                    ).catch((error) => {
                                        if (googleRangeCacheRef.current.key === rangeKey) {
                                            googleRangeCacheRef.current = {
                                                key: '',
                                                promise: null,
                                            };
                                        }
                                        throw error;
                                    }),
                                };
                            }

                            googleRangeCacheRef.current.promise
                                .then((googleEvents) => {
                                    successCallback(googleEvents);
                                })
                                .catch((error) => {
                                    console.error(
                                        'Error fetching Google Calendar events:',
                                        error
                                    );
                                    failureCallback(error);
                                });
                        },
                    },
                ],
                eventDidMount: ({ el, event }) => {
                    el.title = formatEventTooltip(event);
                },
                eventClick: (info) => {
                    if (info.event.extendedProps?.source === 'google') {
                        return;
                    }
                    const rawEvent = info.event.extendedProps?.rawEvent;
                    if (rawEvent) {
                        callbacksRef.current.onEventClick?.(rawEvent);
                    }
                },
                dateClick: (info) => {
                    if (info.view.type === MONTH_VIEW) {
                        switchView(HOURLY_VIEW, info.date);
                        return;
                    }

                    openCreateForSelection(info.date, null, info.allDay);
                },
                select: (info) => {
                    openCreateForSelection(info.start, info.end, info.allDay);
                    calendarInstanceRef.current?.unselect();
                },
                eventDrop: handleRangeMutation,
                eventResize: handleRangeMutation,
            }
        );

        calendarInstanceRef.current = ec;

        return () => {
            didMountRef.current = false;
            if (calendarInstanceRef.current) {
                destroyCalendar(calendarInstanceRef.current);
                calendarInstanceRef.current = null;
            }
        };
    }, []);

    useEffect(() => {
        calendarEventsRef.current = calendarEvents;
        if (!didMountRef.current) {
            return;
        }
        calendarInstanceRef.current?.refetchEvents();
    }, [calendarEvents]);

    useEffect(() => {
        shouldLoadGoogleRef.current = shouldLoadGoogleEvents;
        if (!didMountRef.current) {
            didMountRef.current = true;
            return;
        }
        googleRangeCacheRef.current = { key: '', promise: null };
        calendarInstanceRef.current?.refetchEvents();
    }, [shouldLoadGoogleEvents]);

    return (
        <div className="wrap calendar-card">
            <h1>Calendario</h1>
            <div className="calendar-host ec-dark" ref={calendarContainerRef} />
        </div>
    );
}
