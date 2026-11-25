import { parseISO } from "date-fns";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

function parseServerEvent(item) {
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
    return data.map(parseServerEvent);
}

export async function createEvent(payload) {
    const data = await apiRequest("/api/events", {
        method: "POST",
        body: payload,
        errorMessage: "Errore creazione evento",
    });
    return parseServerEvent(data);
}

export async function updateEvent(eventId, payload) {
    const data = await apiRequest(`/api/events/${eventId}`, {
        method: "PUT",
        body: payload,
        errorMessage: "Errore modifica evento",
    });
    return parseServerEvent(data);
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

export async function login({ email, password, remember }) {
    const data = await apiRequest("/api/login", {
        method: "POST",
        body: { email, password, remember },
        errorMessage: "Login failed. Please try again",
    });
    return data.user;
}
