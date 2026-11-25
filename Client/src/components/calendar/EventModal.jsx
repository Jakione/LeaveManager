import { useEffect, useState } from 'react';
import {
    getValidEventType,
    toInputDate,
} from '../../utils/calendarUtils';
import EventTypeSelector from './EventTypeSelector';
import ErrorBanner from '../ui/ErrorBanner';
import './EventModal.css';

export default function EventModal({
    mode = 'create',
    initialEvent = null,
    initialStartDate = null,
    initialEndDate = null,
    canEdit = true,
    onClose,
    onSubmit,
    onDelete,
}) {
    const isEditMode = mode === 'edit' && Boolean(initialEvent);
    const isReadOnly = isEditMode && !canEdit;

    const [title, setTitle] = useState(isEditMode ? initialEvent.title ?? '' : '');
    const [eventType, setEventType] = useState(
        isEditMode ? getValidEventType(initialEvent.eventType) : 'ferie'
    );
    const [startDate, setStartDate] = useState(() =>
        toInputDate(isEditMode ? initialEvent.startDate : initialStartDate)
    );
    const [endDate, setEndDate] = useState(() =>
        toInputDate(
            isEditMode
                ? initialEvent.endDate
                : (initialEndDate ?? initialStartDate)
        )
    );
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [confirmDelete, setConfirmDelete] = useState(false);

    const isBusy = isSubmitting || isDeleting;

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
        if (error) setError('');
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        if (isReadOnly || isBusy) return;

        const trimmedTitle = title.trim();
        if (!trimmedTitle) {
            setError("Inserisci un titolo per l'evento.");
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

        setError('');
        setIsSubmitting(true);
        try {
            await onSubmit({
                title: trimmedTitle,
                startDate,
                endDate,
                eventType,
            });
        } catch (err) {
            setError(err?.message || "Errore durante il salvataggio dell'evento.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!isEditMode || isReadOnly || !onDelete || isBusy) return;

        if (!confirmDelete) {
            setConfirmDelete(true);
            return;
        }

        setError('');
        setIsDeleting(true);
        try {
            await onDelete(initialEvent.id);
        } catch (err) {
            setError(err?.message || "Errore durante l'eliminazione dell'evento.");
            setConfirmDelete(false);
        } finally {
            setIsDeleting(false);
        }
    };

    const badgeLabel = isEditMode
        ? (isReadOnly ? 'Dettagli evento' : 'Modifica evento')
        : 'Nuovo evento';

    const headingText = isEditMode
        ? (isReadOnly ? 'Dettagli assenza' : 'Modifica evento')
        : 'Aggiungi evento';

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
                        {isEditMode && initialEvent.user && (
                            <p className="event-modal-meta">
                                Creato da <strong>{initialEvent.user}</strong>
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

                {isReadOnly && (
                    <p className="event-modal-notice">
                        Puoi modificare o eliminare solo i tuoi eventi.
                    </p>
                )}

                <form className="event-modal-form" onSubmit={handleSubmit} noValidate>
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
                                    if (error) setError('');
                                }}
                                disabled={isReadOnly || isBusy}
                                required
                            />
                        </div>
                    </div>

                    <ErrorBanner message={error} />

                    <div className="event-modal-actions">
                        {isEditMode && !isReadOnly && onDelete ? (
                            <button
                                type="button"
                                className={`b event-modal-delete ${confirmDelete ? 'confirm' : ''}`}
                                onClick={handleDelete}
                                disabled={isBusy}
                            >
                                {isDeleting
                                    ? 'Eliminazione...'
                                    : confirmDelete
                                        ? 'Conferma eliminazione'
                                        : 'Elimina'}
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
                                    className="b primary"
                                    disabled={isBusy}
                                >
                                    {isSubmitting
                                        ? 'Salvataggio...'
                                        : isEditMode
                                            ? 'Salva modifiche'
                                            : 'Crea evento'}
                                </button>
                            )}
                        </div>
                    </div>
                </form>
            </div>
        </div>
    );
}
