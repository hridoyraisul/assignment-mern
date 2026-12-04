"use client";

import { useCallback, useEffect, useState } from "react";
import { api, pageQuery } from "../lib/api";
import { Pagination } from "./NotesPanel";

const sections = [
  { id: "users", label: "Users" },
  { id: "notes", label: "All notes" },
  { id: "interests", label: "Interests" }
];

export default function AdminPanel() {
  const [section, setSection] = useState("users");
  return (
    <section className="panel">
      <div className="section-heading">
        <div>
          <h2>Administration</h2>
          <p className="muted">Manage accounts and review application data.</p>
        </div>
      </div>
      <div className="subtabs">
        {sections.map((item) => (
          <button
            className={`tab ${section === item.id ? "tab-active" : ""}`}
            key={item.id}
            onClick={() => setSection(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {section === "users" && <UsersSection />}
      {section === "notes" && <AllNotesSection />}
      {section === "interests" && <InterestsSection />}
    </section>
  );
}

function UsersSection() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const [draft, setDraft] = useState({ name: "", email: "", password: "", interests: "" });
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState(null);
  const [savingId, setSavingId] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api(`/api/admin/users?${pageQuery(page)}`);
      setItems(data.items);
      setPagination(data.pagination);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [page]);

  useEffect(() => { load(); }, [load]);

  async function addUser(event) {
    event.preventDefault();
    try {
      await api("/api/admin/users", {
        method: "POST",
        body: JSON.stringify({
          name: draft.name,
          email: draft.email,
          password: draft.password,
          interests: splitInterests(draft.interests)
        })
      });
      setDraft({ name: "", email: "", password: "", interests: "" });
      if (page !== 1) setPage(1);
      else await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  function startEditing(user) {
    setEditingId(user.id);
    setEditDraft({
      name: user.name,
      email: user.email,
      role: user.role,
      interests: user.interests.join(", "),
      password: ""
    });
  }

  async function saveUser(userId) {
    if (!editDraft) return;
    const changes = {
      name: editDraft.name,
      email: editDraft.email,
      role: editDraft.role,
      interests: splitInterests(editDraft.interests)
    };
    if (editDraft.password) changes.password = editDraft.password;

    try {
      setSavingId(userId);
      setError("");
      await api(`/api/admin/users/${userId}`, {
        method: "PUT",
        body: JSON.stringify(changes)
      });
      setEditingId(null);
      setEditDraft(null);
      await load();
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingId(null);
    }
  }

  async function removeUser(user) {
    if (!window.confirm(`Remove ${user.name} and all of their notes and posts?`)) return;
    try {
      await api(`/api/admin/users/${user.id}`, { method: "DELETE" });
      await load();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <div className="admin-content">
      <h3>Add a user</h3>
      <form className="form-grid" onSubmit={addUser}>
        <label>Name<input maxLength={100} onChange={(e) => setDraft({ ...draft, name: e.target.value })} required value={draft.name} /></label>
        <label>Email<input onChange={(e) => setDraft({ ...draft, email: e.target.value })} required type="email" value={draft.email} /></label>
        <label>Temporary password<input minLength={8} maxLength={72} onChange={(e) => setDraft({ ...draft, password: e.target.value })} required type="password" value={draft.password} /></label>
        <label>Interests (comma-separated)<input onChange={(e) => setDraft({ ...draft, interests: e.target.value })} value={draft.interests} /></label>
        <button className="button button-primary" type="submit">Add user</button>
      </form>
      {error && <p className="error-message" role="alert">{error}</p>}
      <h3 className="spaced-heading">Users {pagination ? `(${pagination.total})` : ""}</h3>
      <div className="user-table-wrap">
        <table className="user-table">
          <thead>
            <tr>
              <th scope="col">Name</th>
              <th scope="col">Email</th>
              <th scope="col">Role</th>
              <th scope="col">Interests</th>
              <th scope="col">Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((user) => {
              const isEditing = editingId === user.id;
              return (
                <tr key={user.id}>
                  <td>
                    {isEditing ? (
                      <input
                        aria-label={`Name for ${user.email}`}
                        maxLength={100}
                        onChange={(event) => setEditDraft({ ...editDraft, name: event.target.value })}
                        required
                        value={editDraft.name}
                      />
                    ) : user.name}
                  </td>
                  <td>
                    {isEditing ? (
                      <input
                        aria-label={`Email for ${user.name}`}
                        onChange={(event) => setEditDraft({ ...editDraft, email: event.target.value })}
                        required
                        type="email"
                        value={editDraft.email}
                      />
                    ) : user.email}
                  </td>
                  <td>
                    {isEditing ? (
                      <select
                        aria-label={`Role for ${user.name}`}
                        onChange={(event) => setEditDraft({ ...editDraft, role: event.target.value })}
                        value={editDraft.role}
                      >
                        <option value="user">User</option>
                        <option value="admin">Admin</option>
                      </select>
                    ) : <span className="role-badge">{user.role}</span>}
                  </td>
                  <td>
                    {isEditing ? (
                      <input
                        aria-label={`Interests for ${user.name}`}
                        onChange={(event) => setEditDraft({ ...editDraft, interests: event.target.value })}
                        value={editDraft.interests}
                      />
                    ) : user.interests.join(", ") || "—"}
                  </td>
                  <td>
                    {isEditing ? (
                      <div className="user-row-actions">
                        <input
                          aria-label={`Reset password for ${user.name}`}
                          autoComplete="new-password"
                          maxLength={72}
                          minLength={8}
                          onChange={(event) => setEditDraft({ ...editDraft, password: event.target.value })}
                          placeholder="New password (optional)"
                          type="password"
                          value={editDraft.password}
                        />
                        <button
                          className="button button-primary"
                          disabled={savingId === user.id}
                          onClick={() => saveUser(user.id)}
                          type="button"
                        >
                          {savingId === user.id ? "Saving…" : "Save"}
                        </button>
                        <button
                          className="button button-secondary"
                          onClick={() => {
                            setEditingId(null);
                            setEditDraft(null);
                          }}
                          type="button"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="user-row-actions">
                        <button className="button button-secondary" onClick={() => startEditing(user)}>Edit</button>
                        <button className="button button-danger" onClick={() => removeUser(user)}>Remove</button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <Pagination pagination={pagination} onPage={setPage} />
    </div>
  );
}

function AllNotesSection() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/api/admin/notes?${pageQuery(page)}`)
      .then(setData)
      .catch((requestError) => setError(requestError.message));
  }, [page]);

  return (
    <div className="admin-content">
      <h3>All notes {data ? `(${data.pagination.total})` : ""}</h3>
      {error && <p className="error-message" role="alert">{error}</p>}
      {data?.items.length === 0 && <p className="empty-state">No notes found.</p>}
      <div className="card-list">
        {data?.items.map((note) => (
          <article className="item-card" key={note._id}>
            <div className="section-heading"><h3>{note.title}</h3><span className="muted">Owner: {note.owner}</span></div>
            <p className="preserve-lines">{note.content}</p>
          </article>
        ))}
      </div>
      <Pagination pagination={data?.pagination} onPage={setPage} />
    </div>
  );
}

function InterestsSection() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/api/admin/users/interests?${pageQuery(page)}`)
      .then(setData)
      .catch((requestError) => setError(requestError.message));
  }, [page]);

  return (
    <div className="admin-content">
      <h3>Users grouped by interest</h3>
      {error && <p className="error-message" role="alert">{error}</p>}
      {data?.items.length === 0 && <p className="empty-state">No interests have been added to user profiles.</p>}
      <div className="interest-grid">
        {data?.items.map((group) => (
          <article className="item-card" key={group.interest}>
            <div className="section-heading">
              <h3>{group.interest}</h3>
              <span className="role-badge">{group.userCount}</span>
            </div>
            <ul className="user-list">
              {group.users.map((user) => <li key={user.id}>{user.name} <span className="muted">{user.email}</span></li>)}
            </ul>
          </article>
        ))}
      </div>
      <Pagination pagination={data?.pagination} onPage={setPage} />
    </div>
  );
}

function splitInterests(value) {
  return String(value || "").split(",").map((interest) => interest.trim()).filter(Boolean);
}
