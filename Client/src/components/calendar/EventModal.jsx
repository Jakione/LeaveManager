import { useEffect, useMemo, useState } from 'react';
import {
    getValidEventType,
    hasEventTimeRange,
    isPastDate,
    normalizeTimeString,
    toInputDate,
} from '../../utils/calendarUtils';
import EventTypeSelector from './EventTypeSelector';
import ErrorBanner from '../ui/ErrorBanner';
import WarningBanner from '../ui/WarningBanner';
import './EventModal.css';

const DEFAULT_START_TIME = '09:00';
const DEFAULT_END_TIME = '13:00';

export default function EventModal({
    mode = 'create',
    initialEvent = null,
    initialStartDate = null,
    initialEndDate = null,
    initialStartTime = null,
    initialEndTime = null,
    canEdit = true,
    isResponsabile = false,
    users = [],
    currentUser = null,
    isRequestFlow = false,
    readOnlyNotice = '',
    onClose,
    onSubmit,
    onDelete,
}) {
    const isEditEventMode = mode === 'edit' && Boolean(initialEvent);
    const isEditRequestMode = mode === 'edit-request' && Boolean(initialEvent);
    const hasInitialItem = isEditEventMode || isEditRequestMode;
    const isCreateMode = mode === 'create' && !hasInitialItem;
    const isReadOnly = isEditEventMode && !canEdit;

    const currentUserId = currentUser?.userId ?? null;

    const selectableUsers = useMemo(() => {
        const list = Array.isArray(users) ? [...users] : [];
        if (
            currentUserId != null &&
            !list.some((user) => user.userId === currentUserId)
        ) {
            list.push({
                userId: currentUserId,
                name: currentUser.name || 'Utente corrente',
                color: currentUser.color,
                role: currentUser.role,
            });
        }

        return list.sort((a, b) => {
            if (currentUserId != null) {
                if (a.userId === currentUserId) return -1;
                if (b.userId === currentUserId) return 1;
            }
            return (a.name ?? '').localeCompare(b.name ?? '', 'it', {
                sensitivity: 'base',
            });
        });
    }, [users, currentUserId, currentUser]);

    const canSelectTargetUser =
        isCreateMode &&
        isResponsabile &&
        !isRequestFlow &&
        selectableUsers.length > 0;

    const rawStartTime = hasInitialItem ? initialEvent.startTime : initialStartTime;
    const rawEndTime = hasInitialItem ? initialEvent.endTime : initialEndTime;

    const [selectedUserId, setSelectedUserId] = useState(
        () => currentUserId ?? selectableUsers[0]?.userId ?? ''
    );
    const [title, setTitle] = useState(
        hasInitialItem ? initialEvent.title ?? '' : ''
    );
    const [eventType, setEventType] = useState(
        hasInitialItem ? getValidEventType(initialEvent.eventType) : 'ferie'
    );
    const [startDate, setStartDate] = useState(() =>
        toInputDate(hasInitialItem ? initialEvent.startDate : initialStartDate)
    );
    const [endDate, setEndDate] = useState(() =>
        toInputDate(
            hasInitialItem
                ? initialEvent.endDate
                : (initialEndDate ?? initialStartDate)
        )
    );
    const [isAllDay, setIsAllDay] = useState(
        () => !hasEventTimeRange(rawStartTime, rawEndTime)
    );
    const [startTime, setStartTime] = useState(
        () => normalizeTimeString(rawStartTime) ?? DEFAULT_START_TIME
    );
    const [endTime, setEndTime] = useState(
        () => normalizeTimeString(rawEndTime) ?? DEFAULT_END_TIME
    );
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);
    const [confirmPastDate, setConfirmPastDate] = useState(false);

    const isBusy = isSubmitting || isDeleting;
    const isPastStartDate = !isReadOnly && isPastDate(startDate);

    const resolvedSelectedUserId =
        selectedUserId !== '' &&
        selectableUsers.some((user) => user.userId === Number(selectedUserId))
            ? Number(selectedUserId)
            : (currentUserId ?? selectableUsers[0]?.userId ?? null);

    const selectedUser = useMemo(
        () =>
            selectableUsers.find(
                (user) => user.userId === resolvedSelectedUserId
            ) ?? null,
        [selectableUsers, resolvedSelectedUserId]
    );

    useEffect(() => {
        const handleKeyDown = (event) => {
            if (event.key === 'Escape' && !isBusy) {
                onClose();
            }
        };

        document.addEventListener('keydown', handleKeyDown);
        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [isBusy, onClose]);

    const handleBackdropMouseDown = (event) => {
        if (event.target === event.currentTarget && !isBusy) {
            onClose();
        }
    };

    const handleStartDateChange = (nextStart) => {
        setStartDate(nextStart);
        if (endDate && nextStart && nextStart > endDate) {
            setEndDate(nextStart);
        }
        if (confirmPastDate) setConfirmPastDate(false);
        if (error) setError('');
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (isReadOnly || isBusy) return;

        const trimmedTitle = title.trim();
        if (!trimmedTitle) {
            setError('Inserisci un titolo.');
            return;
        }
        if (trimmedTitle.length > 200) {
            setError('Il titolo non può superare i 200 caratteri.');
            return;
        }
        if (!startDate || !endDate) {
            setError('Seleziona sia la data di inizio che la data di fine.');
            return;
        }
        if (endDate < startDate) {
            setError('La data di fine non può essere precedente alla data di inizio.');
            return;
        }
        if (!isAllDay) {
            if (!startTime || !endTime) {
                setError("Seleziona sia l'ora di inizio che l'ora di fine.");
                return;
            }
            if (startDate === endDate && endTime <= startTime) {
                setError(
                    "Nello stesso giorno l'ora di fine deve essere successiva all'ora di inizio."
                );
                return;
            }
        }
        if (isPastStartDate && !confirmPastDate) {
            setError('');
            setConfirmPastDate(true);
            return;
        }

        setError('');
        setIsSubmitting(true);
        try {
            const submitPayload = {
                title: trimmedTitle,
                startDate,
                endDate,
                startTime: isAllDay ? null : startTime,
                endTime: isAllDay ? null : endTime,
                eventType,
            };

            if (canSelectTargetUser && resolvedSelectedUserId != null) {
                submitPayload.userId = resolvedSelectedUserId;
            }

            await onSubmit(submitPayload);
        } catch (err) {
            setError(err?.message || 'Errore durante il salvataggio.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!hasInitialItem || isReadOnly || !onDelete || isBusy) return;

        if (!confirmDelete) {
            setConfirmDelete(true);
            return;
        }

        setError('');
        setIsDeleting(true);
        try {
            await onDelete(initialEvent.id);
        } catch (err) {
            setError(err?.message || "Errore durante l'operazione.");
            setConfirmDelete(false);
        } finally {
            setIsDeleting(false);
        }
    };

    let badgeLabel = 'Nuovo evento';
    let headingText = 'Aggiungi evento';
    let noticeText = '';
    let submitLabel = isSubmitting ? 'Salvataggio...' : 'Crea evento';
    let deleteLabel = isDeleting
        ? 'Eliminazione...'
        : confirmDelete
          ? 'Conferma eliminazione'
          : 'Elimina';

    if (isEditRequestMode) {
        badgeLabel = 'Modifica richiesta';
        headingText = 'Modifica richiesta in attesa';
        submitLabel = isSubmitting ? 'Salvataggio...' : 'Salva richiesta';
        deleteLabel = isDeleting
            ? 'Annullamento...'
            : confirmDelete
              ? 'Conferma annullamento'
              : 'Annulla richiesta';
    } else if (isEditEventMode) {
        if (isReadOnly) {
            badgeLabel = 'Dettagli evento';
            headingText = 'Dettagli assenza';
            noticeText =
                readOnlyNotice || 'Puoi modificare o eliminare solo i tuoi eventi.';
        } else if (isRequestFlow) {
            badgeLabel = 'Richiesta su evento';
            headingText = 'Richiedi modifica o rimozione';
            noticeText =
                "Le modifiche o la rimozione verranno applicate al calendario dopo l'approvazione di un Responsabile.";
            submitLabel = isSubmitting
                ? 'Invio in corso...'
                : 'Invia richiesta modifica';
            deleteLabel = isDeleting
                ? 'Invio richiesta...'
                : confirmDelete
                  ? 'Conferma richiesta rimozione'
                  : 'Richiedi eliminazione';
        } else {
            badgeLabel = 'Modifica evento';
            headingText = 'Modifica evento';
            submitLabel = isSubmitting ? 'Salvataggio...' : 'Salva modifiche';
        }
    } else if (isRequestFlow) {
        badgeLabel = 'Nuova richiesta';
        headingText = 'Richiedi assenza';
        noticeText =
            'La richiesta verrà inviata ai Responsabili e comparirà sul calendario una volta approvata.';
        submitLabel = isSubmitting ? 'Invio in corso...' : 'Invia richiesta';
    }

    if (!isSubmitting && isPastStartDate && confirmPastDate) {
        submitLabel = isRequestFlow
            ? 'Conferma invio nel passato'
            : 'Conferma data passata';
    }

    const pastDateWarningMessage = isPastStartDate
        ? `Stai selezionando una data precedente a oggi.${
              confirmPastDate
                  ? ' Clicca nuovamente sul pulsante di conferma per procedere.'
                  : ''
          }`
        : '';

    return (
        <div
            className="event-modal-backdrop"
            role="presentation"
            onMouseDown={handleBackdropMouseDown}
        >
            <div
                className="wrap event-modal-card"
                role="dialog"
                aria-modal="true"
                aria-labelledby="event-modal-title"
            >
                <div className="event-modal-header">
                    <div className="event-modal-heading">
                        <span className="badge">{badgeLabel}</span>
                        <h2 id="event-modal-title">{headingText}</h2>
                        {isEditEventMode && initialEvent.user && (
                            <p className="event-modal-meta">
                                Utente: <strong>{initialEvent.user}</strong>
                            </p>
                        )}
                    </div>

                    <button
                        type="button"
                        className="event-modal-close"
                        aria-label="Chiudi modale"
                        onClick={onClose}
                        disabled={isBusy}
                    >
                        &times;
                    </button>
                </div>

                {noticeText && (
                    <p className="event-modal-notice">{noticeText}</p>
                )}

                <form className="event-modal-form" onSubmit={handleSubmit} noValidate>
                    {canSelectTargetUser && (
                        <div className="form-field">
                            <label htmlFor="event-user-select">Utente</label>
                            <div className="event-modal-user-select-wrap">
                                <span
                                    className="event-modal-user-dot"
                                    style={{
                                        backgroundColor:
                                            selectedUser?.color || 'var(--accent)',
                                    }}
                                    aria-hidden="true"
                                />
                                <select
                                    id="event-user-select"
                                    className="event-modal-user-select"
                                    value={resolvedSelectedUserId ?? ''}
                                    onChange={(e) => {
                                        setSelectedUserId(Number(e.target.value));
                                        if (error) setError('');
                                    }}
                                    disabled={isBusy}
                                >
                                    {selectableUsers.map((user) => (
                                        <option key={user.userId} value={user.userId}>
                                            {user.userId === currentUserId
                                                ? `${user.name} (Tu)`
                                                : user.name}
                                        </option>
                                    ))}
                                </select>
                            </div>
                        </div>
                    )}

                    <EventTypeSelector
                        value={eventType}
                        onChange={(nextType) => {
                            setEventType(nextType);
                            if (error) setError('');
                        }}
                        disabled={isReadOnly || isBusy}
                    />

                    <div className="form-field">
                        <label htmlFor="event-title">Titolo</label>
                        <input
                            id="event-title"
                            type="text"
                            placeholder="Es. Ferie, Permesso, Smart working..."
                            maxLength={200}
                            value={title}
                            onChange={(e) => {
                                setTitle(e.target.value);
                                if (error) setError('');
                            }}
                            disabled={isReadOnly || isBusy}
                            autoFocus={!isReadOnly}
                            required
                        />
                    </div>

                    <div className="event-modal-dates">
                        <div className="form-field">
                            <label htmlFor="event-start-date">Data inizio</label>
                            <input
                                id="event-start-date"
                                type="date"
                                value={startDate}
                                onChange={(e) => handleStartDateChange(e.target.value)}
                                disabled={isReadOnly || isBusy}
                                required
                            />
                        </div>

                        <div className="form-field">
                            <label htmlFor="event-end-date">Data fine</label>
                            <input
                                id="event-end-date"
                                type="date"
                                min={startDate || undefined}
                                value={endDate}
                                onChange={(e) => {
                                    setEndDate(e.target.value);
                                    if (confirmPastDate) setConfirmPastDate(false);
                                    if (error) setError('');
                                }}
                                disabled={isReadOnly || isBusy}
                                required
                            />
                        </div>
                    </div>

                    <div className="event-modal-time-toggle-row">
                        <div className="event-modal-time-toggle-info">
                            <span className="event-modal-time-toggle-label">
                                Tutto il giorno
                            </span>
                            <span className="event-modal-time-toggle-hint">
                                {isAllDay
                                    ? "L'evento copre l'intera giornata"
                                    : 'Fascia oraria specifica'}
                            </span>
                        </div>

                        <button
                            type="button"
                            role="switch"
                            aria-checked={isAllDay}
                            aria-label="Evento tutto il giorno"
                            className={`toggle-switch is-compact ${isAllDay ? 'is-on' : ''}`}
                            disabled={isReadOnly || isBusy}
                            onClick={() => {
                                setIsAllDay((prev) => !prev);
                                if (error) setError('');
                            }}
                        >
                            <span className="toggle-switch-thumb" />
                        </button>
                    </div>

                    {!isAllDay && (
                        <div className="event-modal-dates">
                            <div className="form-field">
                                <label htmlFor="event-start-time">Ora inizio</label>
                                <input
                                    id="event-start-time"
                                    type="time"
                                    value={startTime}
                                    onChange={(e) => {
                                        setStartTime(e.target.value);
                                        if (error) setError('');
                                    }}
                                    disabled={isReadOnly || isBusy}
                                    required
                                />
                            </div>

                            <div className="form-field">
                                <label htmlFor="event-end-time">Ora fine</label>
                                <input
                                    id="event-end-time"
                                    type="time"
                                    value={endTime}
                                    onChange={(e) => {
                                        setEndTime(e.target.value);
                                        if (error) setError('');
                                    }}
                                    disabled={isReadOnly || isBusy}
                                    required
                                />
                            </div>
                        </div>
                    )}

                    <WarningBanner message={pastDateWarningMessage} />
                    <ErrorBanner message={error} />

                    <div className="event-modal-actions">
                        {hasInitialItem && !isReadOnly && onDelete ? (
                            <button
                                type="button"
                                className={`b event-modal-delete ${confirmDelete ? 'confirm' : ''}`}
                                onClick={handleDelete}
                                disabled={isBusy}
                            >
                                {deleteLabel}
                            </button>
                        ) : (
                            <span />
                        )}

                        <div className="event-modal-actions-right">
                            <button
                                type="button"
                                className="b"
                                onClick={onClose}
                                disabled={isBusy}
                            >
                                {isReadOnly ? 'Chiudi' : 'Annulla'}
                            </button>

                            {!isReadOnly && (
                                <button
                                    type="submit"
                                    className={`b primary ${
                                        isPastStartDate && confirmPastDate
                                            ? 'warning-confirm'
                                            : ''
                                    }`}
                                    disabled={isBusy}
                                >
                                    {submitLabel}
                                </button>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}
