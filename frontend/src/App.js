// App.js
import React, { useState, useEffect } from "react";
import { authAPI } from "./utils/api";

// Layout Components
import Header from "./components/layout/Header";
import Navigation from "./components/layout/Navigation";
import Notification from "./components/layout/Notification";

// Auth Components
import AuthPage from "./components/auth/AuthPage";

// Page Components
import IssueFeed from "./pages/IssueFeed";
import ReportIssue from "./pages/ReportIssue";
import MyIssues from "./pages/MyIssues";
import Analytics from "./pages/Analytics";
import MapView from "./pages/MapView";
import Admin from "./pages/Admin";

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeView, setActiveView] = useState("feed");
  const [notification, setNotification] = useState(null);
  const [slowStart, setSlowStart] = useState(false);

  useEffect(() => {
    checkAuth();
  }, []);

  // If the first request takes a while (sleeping free server), say so instead of looking frozen
  useEffect(() => {
    if (!loading) return undefined;
    const t = setTimeout(() => setSlowStart(true), 4000);
    return () => clearTimeout(t);
  }, [loading]);

  const checkAuth = async () => {
    const token = localStorage.getItem("token");
    if (token) {
      try {
        const response = await authAPI.getMe();
        if (response.ok) {
          const data = await response.json();
          setUser(data.user);
        } else {
          localStorage.removeItem("token");
        }
      } catch (error) {
        console.error("Auth check failed:", error);
        localStorage.removeItem("token");
      }
    }
    setLoading(false);
  };

  const handleLogin = (userData, token) => {
    localStorage.setItem("token", token);
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setUser(null);
    setActiveView("feed");
  };

  const showNotification = (message, type = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
        <div className="text-center" role="status" aria-live="polite">
          <img src="/logo192.png" alt="" className="splash-logo h-20 w-20 rounded-2xl mx-auto shadow-xl" />
          <h1 className="mt-4 text-2xl font-bold text-gray-900">CivicSync</h1>
          <div className="skeleton h-2 w-40 mx-auto mt-5 rounded-full" style={{ background: "#c7d2fe" }} aria-hidden="true" />
          <p className="mt-4 text-sm text-gray-600">
            {slowStart
              ? "Waking up the server - the free hosting plan can take up to 30 seconds. Thanks for waiting!"
              : "Loading your community..."}
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthPage onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header user={user} onLogout={handleLogout} />
      <Navigation activeView={activeView} setActiveView={setActiveView} isAdmin={user.role === "admin"} />
      <Notification notification={notification} />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-8 pb-24 sm:pb-8">
        {activeView === "feed" && (
          <IssueFeed user={user} showNotification={showNotification} />
        )}
        {activeView === "report" && (
          <ReportIssue
            user={user}
            onSuccess={() => {
              setActiveView("my-issues");
              showNotification("Issue reported successfully!");
            }}
          />
        )}
        {activeView === "my-issues" && (
          <MyIssues user={user} showNotification={showNotification} />
        )}
        {activeView === "analytics" && <Analytics />}
        {activeView === "map" && <MapView />}
        {activeView === "admin" && user.role === "admin" && (
          <Admin showNotification={showNotification} />
        )}
      </main>
    </div>
  );
}
