"use client";

import { useCallback, useEffect, useState } from "react";
import { api, pageQuery } from "../lib/api";

const emptyDraft = { title: "", content: "" };

export default function NotesPanel() {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState(emptyDraft);
  const [editingId, setEditingId] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const loadNotes = useCallback(async () => {
    try {
      const data = await api(`/api/notes?${pageQuery(page)}`);
      setItems(data.items);
      setPagination(data.pagination);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [page]);

  useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  function edit(note) {
    setEditingId(note._id);
    setDraft({ title: note.title, content: note.content });
  }

  function cancelEdit() {
    setEditingId(null);
    setDraft(emptyDraft);
  }

  async function saveNote(event) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const isEditing = Boolean(editingId);
      await api(isEditing ? `/api/notes/${editingId}` : "/api/notes", {
        method: isEditing ? "PUT" : "POST",
        body: JSON.stringify(draft)
      });
      cancelEdit();
      if (!isEditing && page !== 1) {
        setPage(1);
      } else {
        await loadNotes();
      }
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }

  async function removeNote(note) {
    if (!window.confirm(`Delete "${note.title}"? This cannot be undone.`)) return;
    try {
      await api(`/api/notes/${note._id}`, { method: "DELETE" });
      await loadNotes();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="content-grid">
      <div className="panel">
        <div className="section-heading">
          <div>
            <h2>{editingId ? "Edit note" : "New note"}</h2>
            <p className="muted">Only you can access these notes.</p>
          </div>
        </div>
        <form className="form-stack" onSubmit={saveNote}>
          <label>
            Title
            <input
              maxLength={200}
              onChange={(event) => setDraft({ ...draft, title: event.target.value })}
              required
              value={draft.title}
            />
          </label>
          <label>
            Note
            <textarea
              maxLength={50000}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
              required
              rows={8}
              value={draft.content}
            />
          </label>
          {error && <p className="error-message" role="alert">{error}</p>}
          <div className="button-row">
            <button className="button button-primary" disabled={busy} type="submit">
              {busy ? "Saving…" : editingId ? "Save changes" : "Create note"}
            </button>
            {editingId && <button className="button button-secondary" onClick={cancelEdit} type="button">Cancel</button>}
          </div>
        </form>
      </div>

      <div className="panel">
        <div className="section-heading">
          <div>
            <h2>Your notes</h2>
            <p className="muted">{pagination ? `${pagination.total} total` : "Loading notes…"}</p>
          </div>
        </div>
        {items.length === 0 && <p className="empty-state">No notes on this page yet.</p>}
        <div className="card-list">
          {items.map((note) => (
            <article className="item-card" key={note._id}>
              <div className="section-heading">
                <h3>{note.title}</h3>
                <time className="muted" dateTime={note.updatedAt}>
                  {new Date(note.updatedAt).toLocaleDateString()}
                </time>
              </div>
              <p className="preserve-lines">{note.content}</p>
              <div className="button-row">
                <button className="button button-secondary" onClick={() => edit(note)}>Edit</button>
                <button className="button button-danger" onClick={() => removeNote(note)}>Delete</button>
              </div>
            </article>
          ))}
        </div>
        <Pagination pagination={pagination} onPage={setPage} />
      </div>
    </section>
  );
}

export function Pagination({ pagination, onPage }) {
  if (!pagination || pagination.pages <= 1) return null;
  return (
    <div className="pagination">
      <button
        className="button button-secondary"
        disabled={pagination.page <= 1}
        onClick={() => onPage(pagination.page - 1)}
      >
        Previous
      </button>
      <span className="muted">Page {pagination.page} of {pagination.pages}</span>
      <button
        className="button button-secondary"
        disabled={pagination.page >= pagination.pages}
        onClick={() => onPage(pagination.page + 1)}
      >
        Next
      </button>
    </div>
  );
}
