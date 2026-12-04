"use client";

import { useCallback, useEffect, useState } from "react";
import { api, pageQuery } from "../lib/api";
import { Pagination } from "./NotesPanel";

export default function PostsPanel({ user }) {
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [draft, setDraft] = useState({ title: "", content: "" });
  const [authorId, setAuthorId] = useState("");
  const [authorPosts, setAuthorPosts] = useState(null);
  const [authorPage, setAuthorPage] = useState(1);
  const [authorPagination, setAuthorPagination] = useState(null);
  const [error, setError] = useState("");

  const loadPosts = useCallback(async () => {
    try {
      const data = await api(`/api/posts?${pageQuery(page)}`);
      setItems(data.items);
      setPagination(data.pagination);
      setError("");
    } catch (requestError) {
      setError(requestError.message);
    }
  }, [page]);

  useEffect(() => {
    loadPosts();
  }, [loadPosts]);

  async function publish(event) {
    event.preventDefault();
    setError("");
    try {
      await api("/api/posts", { method: "POST", body: JSON.stringify(draft) });
      setDraft({ title: "", content: "" });
      if (page !== 1) setPage(1);
      else await loadPosts();
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  async function findAuthorPosts(event) {
    event.preventDefault();
    setError("");
    setAuthorPage(1);
    try {
      const data = await api(`/api/posts/users/${encodeURIComponent(authorId)}?${pageQuery(1)}`);
      setAuthorPosts(data);
      setAuthorPagination(data.pagination);
    } catch (requestError) {
      setAuthorPosts(null);
      setError(requestError.message);
    }
  }

  async function changeAuthorPage(nextPage) {
    setAuthorPage(nextPage);
    try {
      const data = await api(`/api/posts/users/${encodeURIComponent(authorId)}?${pageQuery(nextPage)}`);
      setAuthorPosts(data);
      setAuthorPagination(data.pagination);
    } catch (requestError) {
      setError(requestError.message);
    }
  }

  return (
    <section className="content-grid">
      <div className="panel">
        <h2>Share a post</h2>
        <p className="muted">Posts are public and visible to everyone.</p>
        <form className="form-stack" onSubmit={publish}>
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
            Post
            <textarea
              maxLength={20000}
              onChange={(event) => setDraft({ ...draft, content: event.target.value })}
              required
              rows={5}
              value={draft.content}
            />
          </label>
          <button className="button button-primary" type="submit">Publish as {user.name}</button>
        </form>
        <hr className="divider" />
        <h3>Find posts by author</h3>
        <p className="muted">Enter a user ID to query their posts.</p>
        <form className="inline-form" onSubmit={findAuthorPosts}>
          <input
            aria-label="Author user ID"
            onChange={(event) => setAuthorId(event.target.value)}
            placeholder="User ID"
            required
            value={authorId}
          />
          <button className="button button-secondary" type="submit">Find posts</button>
        </form>
        {authorPosts && (
          <div className="author-results">
            <h3>{authorPosts.user.name}&apos;s posts</h3>
            {authorPosts.items.length === 0 && <p className="empty-state">No posts found.</p>}
            {authorPosts.items.map((post) => <PostCard key={post._id} post={post} />)}
            <Pagination pagination={authorPagination} onPage={changeAuthorPage} />
          </div>
        )}
      </div>

      <div className="panel">
        <div className="section-heading">
          <div>
            <h2>Public posts</h2>
            <p className="muted">{pagination ? `${pagination.total} total` : "Loading posts…"}</p>
          </div>
        </div>
        {error && <p className="error-message" role="alert">{error}</p>}
        {items.length === 0 && <p className="empty-state">No posts have been published yet.</p>}
        <div className="card-list">
          {items.map((post) => <PostCard key={post._id} post={post} />)}
        </div>
        <Pagination pagination={pagination} onPage={setPage} />
      </div>
    </section>
  );
}

function PostCard({ post }) {
  return (
    <article className="item-card">
      <div className="section-heading">
        <h3>{post.title}</h3>
        <time className="muted" dateTime={post.createdAt}>
          {new Date(post.createdAt).toLocaleDateString()}
        </time>
      </div>
      <p className="preserve-lines">{post.content}</p>
      <small className="muted">Author ID: {post.author}</small>
    </article>
  );
}
