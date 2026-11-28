import LeaveManagerDashboard from "./LeaveManagerDashboard.jsx";
import RegisterUserPage from "./RegisterUserPage.jsx";
import RequestsPage from "./RequestsPage.jsx";
import SettingsPage from "./SettingsPage.jsx";
import UserColorsPage from "./UserColorsPage.jsx";

export const DEFAULT_PAGE = "dashboard";

export const PAGES = {
    dashboard: LeaveManagerDashboard,
    requests: RequestsPage,
    settings: SettingsPage,
    registerUser: RegisterUserPage,
    userColors: UserColorsPage,
};

export function canAccessPage(pageId, { user, requestsEnabled }) {
    if (!(pageId in PAGES) || !user) {
        return false;
    }

    if (pageId === "requests") {
        return Boolean(requestsEnabled);
    }

    if (pageId === "registerUser" || pageId === "userColors") {
        return user.role === "responsabile";
    }

    return true;
}
