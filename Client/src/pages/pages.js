import LeaveManagerDashboard from "./LeaveManagerDashboard.jsx";
import RequestsPage from "./RequestsPage.jsx";
import SettingsPage from "./SettingsPage.jsx";

export const DEFAULT_PAGE = "dashboard";

export const PAGES = {
    dashboard: LeaveManagerDashboard,
    requests: RequestsPage,
    settings: SettingsPage,
};

export function canAccessPage(pageId, { user, requestsEnabled }) {
    if (!(pageId in PAGES) || !user) {
        return false;
    }

    if (pageId === "requests") {
        return Boolean(requestsEnabled);
    }

    return true;
}
