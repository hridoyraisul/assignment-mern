"use client";

import { useEffect, useState } from "react";
import AuthPanel from "./components/AuthPanel";
import AdminPanel from "./components/AdminPanel";
import NotesPanel from "./components/NotesPanel";
import PostsPanel from "./components/PostsPanel";
import { api, ApiError } from "./lib/api";

const tabs = [
  { id: "notes", label: "My notes" },
  { id: "posts", label: "Public posts" },
  { id: "admin", label: "Administration", adminOnly: true }
];

export default function Home() {
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("notes");
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");

  useEffect(() => {
    api("/api/auth/me")
      .then(({ user: currentUser }) => setUser(currentUser))
      .catch((error) => {
        if (error instanceof ApiError && error.status === 401) {
          setUser(null);
        } else {
          setSessionError(error.message);
        }
      })
      .finally(() => setCheckingSession(false));
  }, []);

  async function signOut() {
    try {
      await api("/api/auth/logout", { method: "POST" });
      setUser(null);
      setActiveTab("notes");
    } catch (error) {
      window.alert(error.message);
    }
  }

  if (checkingSession) {
    return <main className="page-shell"><p className="muted">Checking your session…</p></main>;
  }

  if (sessionError) {
    return (
      <main className="auth-shell">
        <section className="panel auth-panel">
          <h1>Unable to connect</h1>
          <p className="error-message" role="alert">{sessionError}</p>
          <button className="button button-primary retry-button" onClick={() => window.location.reload()}>
            Try again
          </button>
        </section>
      </main>
    );
  }

  if (!user) {
    return <AuthPanel onAuthenticated={setUser} />;
  }

  const visibleTabs = tabs.filter((tab) => !tab.adminOnly || user.role === "admin");

  return (
    <main className="page-shell">
      <header className="topbar">
        <div>
          <p className="eyebrow">Secure Note-Taking Application</p>
          <h1>Welcome, {user.name}</h1>
        </div>
        <div className="account-actions">
          <span className="role-badge">{user.role}</span>
          <button className="button button-secondary" onClick={signOut}>Sign out</button>
        </div>
      </header>

      <nav className="tabs" aria-label="Main navigation">
        {visibleTabs.map((tab) => (
          <button
            className={`tab ${activeTab === tab.id ? "tab-active" : ""}`}
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </nav>

      {activeTab === "notes" && <NotesPanel />}
      {activeTab === "posts" && <PostsPanel user={user} />}
      {activeTab === "admin" && user.role === "admin" && <AdminPanel />}
    </main>
  );
}
