import Header from './Header.jsx'
import Footer from './Footer.jsx'
import LoginPage from './LoginPage.jsx'
import LeaveManagerDashboard from './LeaveManagerDashboard.jsx'
import { useState, useEffect } from 'react'

export default function App() {
  const [currentUser, setCurrentUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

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
      }
  };

  if (isAuthLoading) {
      return (
          <main className="login-page">
              <p style={{ color: "var(--text-muted)" }}>Checking session...</p>
          </main>
      );
  }

  if (!currentUser) {
      return <LoginPage onLoginSuccess={setCurrentUser} />;
  }

  return (
      <>
          <Header name={currentUser.name} onLogout={handleLogout} />
          <LeaveManagerDashboard currentUser={currentUser} />
          <Footer />
      </>
  );
}
