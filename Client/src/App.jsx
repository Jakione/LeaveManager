import { useState, useEffect, useCallback } from 'react'
import Header from './components/layout/Header.jsx'
import Footer from './components/layout/Footer.jsx'
import LoginPage from './pages/LoginPage.jsx'
import { DEFAULT_PAGE, PAGES, canAccessPage } from './pages/pages.js'
import {
  getCurrentUser,
  getRequests,
  getSettings,
  logout as apiLogout,
} from './services/api.js'

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [requestsEnabled, setRequestsEnabled] = useState(true);
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0);
  const [activePage, setActivePage] = useState(DEFAULT_PAGE);

  const isResponsabile = currentUser?.role === 'responsabile';

  useEffect(() => {
      const url = new URL(window.location.href);
      if (url.searchParams.has('google')) {
          url.searchParams.delete('google');
          url.searchParams.delete('reason');
          const nextSearch = url.searchParams.toString();
          const cleanUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
          window.history.replaceState({}, '', cleanUrl);
      }

      const bootstrapSession = async () => {
          try {
              const user = await getCurrentUser();
              const settings = await getSettings().catch((err) => {
                  console.error("Error fetching settings from server:", err);
                  return { requestsEnabled: true };
              });

              setCurrentUser(user);
              setRequestsEnabled(Boolean(settings.requestsEnabled));
          } catch (error) {
              if (error.status !== 401) {
                  console.error("Error fetching currentUser from server:", error);
              }
              setCurrentUser(null);
          } finally {
              setIsAuthLoading(false);
          }
      };

      bootstrapSession();
  }, []);

  const refreshPendingRequestsCount = useCallback(async () => {
      if (!isResponsabile || !requestsEnabled) {
          setPendingRequestsCount(0);
          return;
      }

      try {
          const pendingRequests = await getRequests('pending');
          setPendingRequestsCount(pendingRequests.length);
      } catch (error) {
          console.error("Error fetching pending requests:", error);
      }
  }, [isResponsabile, requestsEnabled]);

  useEffect(() => {
      if (!isResponsabile || !requestsEnabled) {
          return undefined;
      }

      let isCancelled = false;

      getRequests('pending')
          .then((pendingRequests) => {
              if (!isCancelled) {
                  setPendingRequestsCount(pendingRequests.length);
              }
          })
          .catch((error) => {
              if (!isCancelled) {
                  console.error("Error fetching pending requests:", error);
              }
          });

      return () => {
          isCancelled = true;
      };
  }, [currentUser?.userId, isResponsabile, requestsEnabled]);

  const handleLoginSuccess = async (user) => {
      setCurrentUser(user);
      setActivePage(DEFAULT_PAGE);
      try {
          const settings = await getSettings();
          setRequestsEnabled(Boolean(settings.requestsEnabled));
      } catch (error) {
          console.error("Error fetching settings after login:", error);
      }
  };

  const handleLogout = async () => {
      try {
          await apiLogout();
      } catch (error) {
          console.error("Error logging out:", error);
      } finally {
          setCurrentUser(null);
          setPendingRequestsCount(0);
          setActivePage(DEFAULT_PAGE);
      }
  };

  const handleNavigate = (page) => {
      if (canAccessPage(page, { user: currentUser, requestsEnabled })) {
          setActivePage(page);
      } else {
          setActivePage(DEFAULT_PAGE);
      }
  };

  if (isAuthLoading) {
      return (
          <main className="centered-page">
              <p className="status-message">Checking session...</p>
          </main>
      );
  }

  if (!currentUser) {
      return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  const resolvedPage = canAccessPage(activePage, {
      user: currentUser,
      requestsEnabled,
  })
      ? activePage
      : DEFAULT_PAGE;

  const visiblePendingCount =
      isResponsabile && requestsEnabled
          ? pendingRequestsCount
          : 0;

  const ActivePage = PAGES[resolvedPage] ?? PAGES[DEFAULT_PAGE];

  return (
      <>
          <Header
              user={currentUser}
              isResponsabile={isResponsabile}
              requestsEnabled={requestsEnabled}
              pendingRequestsCount={visiblePendingCount}
              activePage={resolvedPage}
              onNavigate={handleNavigate}
              onLogout={handleLogout}
              onUserChange={setCurrentUser}
          />
          <ActivePage
              currentUser={currentUser}
              isResponsabile={isResponsabile}
              onCurrentUserChange={setCurrentUser}
              requestsEnabled={requestsEnabled}
              onRequestsEnabledChange={setRequestsEnabled}
              pendingRequestsCount={visiblePendingCount}
              onRefreshPendingCount={refreshPendingRequestsCount}
              onNavigate={handleNavigate}
          />
          <Footer />
      </>
  );
}
