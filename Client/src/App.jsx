import Header from './components/layout/Header.jsx'
import Footer from './components/layout/Footer.jsx'
import LoginPage from './pages/LoginPage.jsx'
import LeaveManagerDashboard from './pages/LeaveManagerDashboard.jsx'
import SettingsPage from './pages/SettingsPage.jsx'
import { useState, useEffect } from 'react'

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [activePage, setActivePage] = useState("dashboard");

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
          setActivePage("dashboard");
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

  return (
      <>
          <Header
              name={currentUser.name}
              onNavigate={setActivePage}
              onLogout={handleLogout}
          />
          {activePage === "settings" ? (
              <SettingsPage
                  currentUser={currentUser}
                  onBack={() => setActivePage("dashboard")}
              />
          ) : (
              <LeaveManagerDashboard currentUser={currentUser} />
          )}
          <Footer />
      </>
  );
}
