import { parseISO } from "date-fns";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

/** Converts ISO `startDate` and `endDate` strings from a server item into `Date` objects. */
function parseDateRangeItem(item) {
    return {
        ...item,
        startDate: parseISO(item.startDate),
        endDate: parseISO(item.endDate),
    };
}

/** Sends an authenticated JSON HTTP request to the backend API and throws on non-2xx responses. */
export async function apiRequest(endpoint, { method = "GET", body, errorMessage } = {}) {
    const upperMethod = method.toUpperCase();
    const headers = {};

    if (upperMethod !== "GET" && upperMethod !== "HEAD") {
        headers["X-Requested-With"] = "XMLHttpRequest";
    }

    if (body !== undefined) {
        headers["Content-Type"] = "application/json";
    }

    const options = {
        method: upperMethod,
        credentials: "include",
    };

    if (Object.keys(headers).length > 0) {
        options.headers = headers;
    }

    if (body !== undefined) {
        options.body = JSON.stringify(body);
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, options);
    const data = await response.json().catch(() => null);

    if (!response.ok) {
        const message =
            data?.error ||
            `${errorMessage || "Errore richiesta API"} (${response.status})`;
        const error = new Error(message);
        error.status = response.status;
        throw error;
    }

    return data;
}

/** Fetches all approved calendar events from the server. */
export async function getEvents() {
    const data = await apiRequest("/api/events", {
        errorMessage: "Errore caricamento eventi",
    });
    return data.map(parseDateRangeItem);
}

/** Creates a new calendar event (or a pending request when the request system applies). */
export async function createEvent(payload) {
    const data = await apiRequest("/api/events", {
        method: "POST",
        body: payload,
        errorMessage: "Errore creazione evento",
    });
    return parseDateRangeItem(data);
}

/** Updates an existing calendar event by ID. */
export async function updateEvent(eventId, payload) {
    const data = await apiRequest(`/api/events/${eventId}`, {
        method: "PUT",
        body: payload,
        errorMessage: "Errore modifica evento",
    });
    return parseDateRangeItem(data);
}

/** Deletes an existing calendar event by ID. */
export async function deleteEvent(eventId) {
    await apiRequest(`/api/events/${eventId}`, {
        method: "DELETE",
        errorMessage: "Errore eliminazione evento",
    });
}

/** Registers a new user account (restricted to managers). */
export async function registerUser(payload) {
    const data = await apiRequest("/api/register", {
        method: "POST",
        body: payload,
        errorMessage: "Errore registrazione utente",
    });
    return data.user;
}

/** Fetches the list of registered users with their colors and roles. */
export async function getUsers() {
    return apiRequest("/api/users", {
        errorMessage: "Errore caricamento utenti",
    });
}

/** Updates the role (`responsabile` or `dipendente`) of the specified user. */
export async function updateUserRole(userId, role) {
    const data = await apiRequest(`/api/users/${userId}/role`, {
        method: "PUT",
        body: { role },
        errorMessage: "Errore aggiornamento ruolo utente",
    });
    return data.user;
}

/** Fetches the default user color palette defined on the server (restricted to managers). */
export async function getDefaultUserColors() {
    const data = await apiRequest("/api/users/colors", {
        errorMessage: "Errore caricamento colori predefiniti",
    });
    return data.defaultColors ?? [];
}

/** Updates the calendar hex color (`#RRGGBB`) of the specified user (restricted to managers). */
export async function updateUserColor(userId, color) {
    const data = await apiRequest(`/api/users/${userId}/color`, {
        method: "PUT",
        body: { color },
        errorMessage: "Errore aggiornamento colore utente",
    });
    return data.user;
}

/** Updates the current user's email notification preferences (`PATCH /api/users/me/notifications`). */
export async function updateNotificationPreferences(preferences) {
    const data = await apiRequest("/api/users/me/notifications", {
        method: "PATCH",
        body: preferences,
        errorMessage: "Errore aggiornamento preferenze di notifica",
    });
    return data.notificationPreferences;
}

/** Updates the authenticated user's password (`PATCH /api/users/me/password`) and returns the refreshed user object. */
export async function changePassword({ currentPassword, newPassword, confirmPassword }) {
    const data = await apiRequest("/api/users/me/password", {
        method: "PATCH",
        body: { currentPassword, newPassword, confirmPassword },
        errorMessage: "Errore aggiornamento password",
    });
    return data.user;
}

/** Fetches the global application settings (such as `requestsEnabled`). */
export async function getSettings() {
    return apiRequest("/api/settings", {
        errorMessage: "Errore caricamento impostazioni",
    });
}

/** Updates the global application settings (restricted to managers). */
export async function updateSettings(payload) {
    return apiRequest("/api/settings", {
        method: "PUT",
        body: payload,
        errorMessage: "Errore salvataggio impostazioni",
    });
}

/** Fetches leave requests, optionally filtered by status (`pending`, `approved`, or `rejected`). */
export async function getRequests(status) {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const data = await apiRequest(`/api/requests${query}`, {
        errorMessage: "Errore caricamento richieste",
    });
    return data.map(parseDateRangeItem);
}

/** Submits a new create, update, or delete leave request. */
export async function createRequest(payload) {
    const data = await apiRequest("/api/requests", {
        method: "POST",
        body: payload,
        errorMessage: "Errore invio richiesta",
    });
    return parseDateRangeItem(data);
}

/** Updates the details of a pending leave request owned by the current user. */
export async function updateRequest(requestId, payload) {
    const data = await apiRequest(`/api/requests/${requestId}`, {
        method: "PUT",
        body: payload,
        errorMessage: "Errore modifica richiesta",
    });
    return parseDateRangeItem(data);
}

/** Approves a pending leave request and applies the corresponding calendar event change. */
export async function approveRequest(requestId) {
    const data = await apiRequest(`/api/requests/${requestId}/approve`, {
        method: "PATCH",
        errorMessage: "Errore approvazione richiesta",
    });
    return {
        request: parseDateRangeItem(data.request),
        event: data.event ? parseDateRangeItem(data.event) : null,
    };
}

/** Rejects a pending leave request by ID. */
export async function rejectRequest(requestId) {
    const data = await apiRequest(`/api/requests/${requestId}/reject`, {
        method: "PATCH",
        errorMessage: "Errore rifiuto richiesta",
    });
    return {
        request: parseDateRangeItem(data.request),
    };
}

/** Cancels and deletes a pending leave request by ID. */
export async function cancelRequest(requestId) {
    return apiRequest(`/api/requests/${requestId}`, {
        method: "DELETE",
        errorMessage: "Errore annullamento richiesta",
    });
}

/** Fetches the currently authenticated user from the active session. */
export async function getCurrentUser() {
    const data = await apiRequest("/api/me", {
        errorMessage: "Errore verifica sessione",
    });
    return data.user;
}

/** Authenticates the user with email and password and starts a session. */
export async function login({ email, password, remember = false }) {
    const data = await apiRequest("/api/login", {
        method: "POST",
        body: { email, password, remember },
        errorMessage: "Accesso non riuscito. Riprova.",
    });
    return data.user;
}

/** Logs out the current user and clears the server session. */
export async function logout() {
    return apiRequest("/api/logout", {
        method: "POST",
        errorMessage: "Errore durante il logout",
    });
}

/** Returns the direct backend URL to initiate the Google Calendar OAuth 2.0 redirect flow. */
export function getGoogleConnectUrl() {
    return `${API_BASE_URL}/api/google/connect`;
}

/** Disconnects the linked Google Calendar account and returns the updated user object. */
export async function disconnectGoogleAccount() {
    const data = await apiRequest("/api/google/disconnect", {
        method: "POST",
        errorMessage: "Errore scollegamento Google Calendar",
    });
    return data.user;
}

/** Fetches personal Google Calendar events for the specified ISO 8601 range (`start` to `end`). */
export async function getGoogleCalendarEvents(start, end) {
    const params = new URLSearchParams({ start, end });
    return apiRequest(`/api/google/events?${params.toString()}`, {
        errorMessage: "Errore caricamento eventi Google Calendar",
    });
}
