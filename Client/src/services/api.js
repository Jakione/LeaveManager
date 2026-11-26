import { parseISO } from "date-fns";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

function parseDateRangeItem(item) {
    return {
        ...item,
        startDate: parseISO(item.startDate),
        endDate: parseISO(item.endDate),
    };
}

export async function apiRequest(endpoint, { method = "GET", body, errorMessage } = {}) {
    const options = {
        method,
        credentials: "include",
    };

    if (body !== undefined) {
        options.headers = { "Content-Type": "application/json" };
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

export async function getEvents() {
    const data = await apiRequest("/api/events", {
        errorMessage: "Errore caricamento eventi",
    });
    return data.map(parseDateRangeItem);
}

export async function createEvent(payload) {
    const data = await apiRequest("/api/events", {
        method: "POST",
        body: payload,
        errorMessage: "Errore creazione evento",
    });
    return parseDateRangeItem(data);
}

export async function updateEvent(eventId, payload) {
    const data = await apiRequest(`/api/events/${eventId}`, {
        method: "PUT",
        body: payload,
        errorMessage: "Errore modifica evento",
    });
    return parseDateRangeItem(data);
}

export async function deleteEvent(eventId) {
    await apiRequest(`/api/events/${eventId}`, {
        method: "DELETE",
        errorMessage: "Errore eliminazione evento",
    });
}

export async function getUsers() {
    return apiRequest("/api/users", {
        errorMessage: "Errore caricamento utenti",
    });
}

export async function updateUserRole(userId, role) {
    const data = await apiRequest(`/api/users/${userId}/role`, {
        method: "PUT",
        body: { role },
        errorMessage: "Errore aggiornamento ruolo utente",
    });
    return data.user;
}

export async function getSettings() {
    return apiRequest("/api/settings", {
        errorMessage: "Errore caricamento impostazioni",
    });
}

export async function updateSettings(payload) {
    return apiRequest("/api/settings", {
        method: "PUT",
        body: payload,
        errorMessage: "Errore salvataggio impostazioni",
    });
}

export async function getRequests(status) {
    const query = status ? `?status=${encodeURIComponent(status)}` : "";
    const data = await apiRequest(`/api/requests${query}`, {
        errorMessage: "Errore caricamento richieste",
    });
    return data.map(parseDateRangeItem);
}

export async function createRequest(payload) {
    const data = await apiRequest("/api/requests", {
        method: "POST",
        body: payload,
        errorMessage: "Errore invio richiesta",
    });
    return parseDateRangeItem(data);
}

export async function updateRequest(requestId, payload) {
    const data = await apiRequest(`/api/requests/${requestId}`, {
        method: "PUT",
        body: payload,
        errorMessage: "Errore modifica richiesta",
    });
    return parseDateRangeItem(data);
}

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

export async function rejectRequest(requestId) {
    const data = await apiRequest(`/api/requests/${requestId}/reject`, {
        method: "PATCH",
        errorMessage: "Errore rifiuto richiesta",
    });
    return {
        request: parseDateRangeItem(data.request),
    };
}

export async function cancelRequest(requestId) {
    return apiRequest(`/api/requests/${requestId}`, {
        method: "DELETE",
        errorMessage: "Errore annullamento richiesta",
    });
}

export async function getCurrentUser() {
    const data = await apiRequest("/api/me", {
        errorMessage: "Errore verifica sessione",
    });
    return data.user;
}

export async function login({ email, password, remember = false }) {
    const data = await apiRequest("/api/login", {
        method: "POST",
        body: { email, password, remember },
        errorMessage: "Login failed. Please try again",
    });
    return data.user;
}

export async function logout() {
    return apiRequest("/api/logout", {
        method: "POST",
        errorMessage: "Errore durante il logout",
    });
}
