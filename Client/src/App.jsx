import Header from './components/layout/Header.jsx'
import Footer from './components/layout/Footer.jsx'
import LoginPage from './pages/LoginPage.jsx'
import { DEFAULT_PAGE, PAGES } from './pages/pages.js'
import { useState, useEffect } from 'react'

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [activePage, setActivePage] = useState(DEFAULT_PAGE);

  useEffect(() => {
      const fetchCurrentUser = async () => {
          try {
              const response = await fetch("http://localhost:8080/api/me", {
                  credentials: "include",
              });

              if (response.status === 401) {
                  setCurrentUser(null);
                  return;
              }

              if (!response.ok) {
                  throw new Error(`HTTP error! status in /api/me: ${response.status}`);
              }

              const data = await response.json();
              setCurrentUser(data.user);
          } catch (error) {
              console.error("Error fetching currentUser from server:", error);
              setCurrentUser(null);
          } finally {
              setIsAuthLoading(false);
          }
      };

      fetchCurrentUser();
  }, []);

  const handleLogout = async () => {
      try {
          await fetch("http://localhost:8080/api/logout", {
              method: "POST",
              credentials: "include",
          });
      } catch (error) {
          console.error("Error logging out:", error);
      } finally {
          setCurrentUser(null);
          setActivePage(DEFAULT_PAGE);
      }
  };

  const handleNavigate = (page) => {
      if (page in PAGES) {
          setActivePage(page);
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
      return <LoginPage onLoginSuccess={setCurrentUser} />;
  }

  const ActivePage = PAGES[activePage] ?? PAGES[DEFAULT_PAGE];

  return (
      <>
          <Header
              name={currentUser.name}
              activePage={activePage}
              onNavigate={handleNavigate}
              onLogout={handleLogout}
          />
          <ActivePage
              currentUser={currentUser}
              onNavigate={handleNavigate}
          />
          <Footer />
      </>
  );
}
