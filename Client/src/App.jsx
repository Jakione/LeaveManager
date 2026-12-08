import { useState, useEffect, useCallback } from 'react'
import ForcePasswordChangeModal from './components/auth/ForcePasswordChangeModal.jsx'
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
  const mustChangePassword = Boolean(currentUser?.mustChangePassword);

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
              setCurrentUser(user);
              if (!user?.mustChangePassword) {
                  const settings = await getSettings().catch((err) => {
                      console.error("Error fetching settings from server:", err);
                      return { requestsEnabled: true };
                  });
                  setRequestsEnabled(Boolean(settings.requestsEnabled));
              }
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
      if (!isResponsabile || !requestsEnabled || mustChangePassword) {
          setPendingRequestsCount(0);
          return;
      }

      try {
          const pendingRequests = await getRequests('pending');
          setPendingRequestsCount(pendingRequests.length);
      } catch (error) {
          console.error("Error fetching pending requests:", error);
      }
  }, [isResponsabile, requestsEnabled, mustChangePassword]);

  useEffect(() => {
      if (!isResponsabile || !requestsEnabled || mustChangePassword) {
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
  }, [currentUser?.userId, isResponsabile, requestsEnabled, mustChangePassword]);

  const handleLoginSuccess = async (user) => {
      setCurrentUser(user);
      setActivePage(DEFAULT_PAGE);
      if (!user?.mustChangePassword) {
          try {
              const settings = await getSettings();
              setRequestsEnabled(Boolean(settings.requestsEnabled));
          } catch (error) {
              console.error("Error fetching settings after login:", error);
          }
      }
  };

  const handlePasswordChanged = async (updatedUser) => {
      setCurrentUser(updatedUser);
      try {
          const settings = await getSettings();
          setRequestsEnabled(Boolean(settings.requestsEnabled));
      } catch (error) {
          console.error("Error fetching settings after password change:", error);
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
              <p className="status-message">Verifica sessione in corso...</p>
          </main>
      );
  }

  if (!currentUser) {
      return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  if (mustChangePassword) {
      return (
          <>
              <div
                  className="app-shell-locked"
                  inert={true}
                  aria-hidden="true"
              >
                  <Header
                      user={currentUser}
                      isResponsabile={isResponsabile}
                      requestsEnabled={false}
                      pendingRequestsCount={0}
                      activePage={DEFAULT_PAGE}
                      onNavigate={() => {}}
                      onLogout={() => {}}
                      onUserChange={() => {}}
                  />
                  <main className="locked-shell-placeholder">
                      <section className="wrap">
                          <h1>Calendario bloccato</h1>
                          <p className="status-message">
                              Completa il cambio della password temporanea per
                              accedere a LeaveManager.
                          </p>
                      </section>
                  </main>
                  <Footer />
              </div>

              <ForcePasswordChangeModal
                  userName={currentUser.name}
                  onPasswordChanged={handlePasswordChanged}
                  onLogout={handleLogout}
              />
          </>
      );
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
