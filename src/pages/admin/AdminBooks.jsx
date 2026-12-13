import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import Modal from "../../components/common/Modal";
import { booksApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import "../../styles/admin-manage.css";
import "../../styles/admin-shared.css";

const EMPTY = { name: "", author: "", genre: "", price: "", stock: "", pages: "", language: "English", publicationYear: "", description: "", image: "" };
const MAX_IMAGE_BYTES = 400 * 1024;

function stockBadge(stock) {
  if (stock <= 0) return <span className="fl-badge fl-b-red">Sold Out</span>;
  if (stock <= 5) return <span className="fl-badge fl-b-amber">{stock} left</span>;
  return <span className="fl-badge fl-b-green">{stock} available</span>;
}

export default function AdminBooks() {
  const [books, setBooks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [genre, setGenre] = useState("All");
  const [editing, setEditing] = useState(null); // null | { book: object|null }

  const load = useCallback(async () => {
    try {
      setBooks((await booksApi.list()).books);
      setError("");
    } catch (e) {
      setError(apiError(e, "Could not load books."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const genres = useMemo(() => [...new Set(books.map((b) => b.genre).filter(Boolean))].sort(), [books]);
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return books.filter(
      (b) =>
        (genre === "All" || b.genre === genre) &&
        (b.name.toLowerCase().includes(q) || b.author.toLowerCase().includes(q) || b.genre.toLowerCase().includes(q) || b.id.toLowerCase().includes(q))
    );
  }, [books, search, genre]);

  async function handleDelete(book) {
    if (!confirm(`Delete "${book.name}"? It will be removed from the store and from customers' carts. Past orders keep their record.`)) return;
    try {
      await booksApi.remove(book.id);
      setNotice(`"${book.name}" was deleted.`);
      load();
    } catch (e) {
      setError(apiError(e));
    }
  }

  return (
    <AdminLayout pageClass="page-admin-manage" title="Books" subtitle="Add, edit and delete books, and manage prices and stock.">
      {error && <div className="fl-alert fl-alert-error">{error}</div>}
      {notice && <div className="fl-alert fl-alert-success">{notice}</div>}

      <div className="stats-grid">
        <AdminCard icon="bi-book" label="Total Books" value={books.length} />
        <AdminCard icon="bi-box-seam" label="Copies in Stock" value={books.reduce((s, b) => s + b.stock, 0)} />
        <AdminCard icon="bi-exclamation-triangle" label="Low Stock" value={books.filter((b) => b.stock > 0 && b.stock <= 5).length} />
        <AdminCard icon="bi-x-circle" label="Sold Out" value={books.filter((b) => b.stock <= 0).length} />
      </div>

      <div className="filter-card">
        <div className="filter-row">
          <div className="search-box">
            <i className="bi bi-search"></i>
            <input type="text" placeholder="Search by name, author, genre or ID..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="filter-select" value={genre} onChange={(e) => setGenre(e.target.value)}>
            <option value="All">All Genres</option>
            {genres.map((g) => <option key={g} value={g}>{g}</option>)}
          </select>
          <button className="fl-btn fl-btn-primary" onClick={() => setEditing({ book: null })}><i className="bi bi-plus-circle"></i> Add Book</button>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <h2>Book Catalogue</h2>
          <span className="count-label">{filtered.length + (filtered.length === 1 ? " book" : " books")}</span>
        </div>
        <div className="table-responsive">
          <table>
            <thead><tr><th>Book</th><th>Genre</th><th>Price</th><th>Stock</th><th>Action</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="5"><div className="empty-state">Loading books...</div></td></tr>
              ) : !filtered.length ? (
                <tr><td colSpan="5"><div className="empty-state"><i className="bi bi-book"></i><strong>No books found</strong><div>Use “Add Book” to create one.</div></div></td></tr>
              ) : (
                filtered.map((b) => (
                  <tr key={b.id}>
                    <td>
                      <div className="d-flex align-items-center gap-3">
                        <div className="fl-thumb">{b.image ? <img src={b.image} alt="" /> : <i className="bi bi-book"></i>}</div>
                        <div><div className="customer-name">{b.name}</div><div className="customer-email">{b.id} · {b.author}</div></div>
                      </div>
                    </td>
                    <td><span className="method-badge">{b.genre}</span></td>
                    <td><span className="amount">{money(b.price)}</span></td>
                    <td>{stockBadge(b.stock)}</td>
                    <td>
                      <div className="fl-actions">
                        <button className="fl-btn fl-btn-light fl-btn-sm" onClick={() => setEditing({ book: b })}><i className="bi bi-pencil"></i> Edit</button>
                        <button className="fl-btn fl-btn-danger fl-btn-sm" onClick={() => handleDelete(b)}><i className="bi bi-trash3"></i> Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editing && (
        <BookDialog
          book={editing.book}
          genres={genres}
          onClose={() => setEditing(null)}
          onSaved={(message) => { setEditing(null); setNotice(message); load(); }}
        />
      )}
    </AdminLayout>
  );
}

function BookDialog({ book, genres, onClose, onSaved }) {
  const [form, setForm] = useState(book ? { ...EMPTY, ...book, pages: book.pages ?? "", publicationYear: book.publicationYear ?? "" } : EMPTY);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  function onFile(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) return setError("Please choose a PNG, JPG, WEBP or GIF image.");
    if (file.size > MAX_IMAGE_BYTES) return setError("Image is too large. Please use one under 400 KB, or paste an image URL.");
    const reader = new FileReader();
    reader.onload = () => { setError(""); setForm((f) => ({ ...f, image: reader.result })); };
    reader.readAsDataURL(file);
  }

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (book) await booksApi.update(book.id, form);
      else await booksApi.create(form);
      onSaved(book ? `"${form.name}" was updated.` : `"${form.name}" was added.`);
    } catch (err) {
      setError(apiError(err));
      setBusy(false);
    }
  }

  return (
    <Modal
      wide
      title={book ? `Edit ${book.id}` : "Add a new book"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="fl-btn fl-btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" form="book-form" className="fl-btn fl-btn-primary" disabled={busy}>{busy ? "Saving..." : book ? "Save changes" : "Add book"}</button>
        </>
      }
    >
      {error && <div className="fl-alert fl-alert-error">{error}</div>}
      <form id="book-form" onSubmit={submit}>
        <div className="fl-row">
          <div className="fl-field"><label htmlFor="b-name">Book name</label><input id="b-name" className="fl-input" value={form.name} onChange={set("name")} required minLength={2} maxLength={200} /></div>
          <div className="fl-field"><label htmlFor="b-author">Author</label><input id="b-author" className="fl-input" value={form.author} onChange={set("author")} required minLength={2} maxLength={120} /></div>
        </div>
        <div className="fl-row">
          <div className="fl-field">
            <label htmlFor="b-genre">Genre</label>
            <input id="b-genre" className="fl-input" list="genre-list" value={form.genre} onChange={set("genre")} required minLength={2} maxLength={60} />
            <datalist id="genre-list">{genres.map((g) => <option key={g} value={g} />)}</datalist>
          </div>
          <div className="fl-field"><label htmlFor="b-lang">Language</label><input id="b-lang" className="fl-input" value={form.language} onChange={set("language")} maxLength={40} /></div>
        </div>
        <div className="fl-row">
          <div className="fl-field"><label htmlFor="b-price">Price (Rs.)</label><input id="b-price" type="number" min="0" step="0.01" className="fl-input" value={form.price} onChange={set("price")} required /></div>
          <div className="fl-field"><label htmlFor="b-stock">Available stock</label><input id="b-stock" type="number" min="0" step="1" className="fl-input" value={form.stock} onChange={set("stock")} required /></div>
        </div>
        <div className="fl-row">
          <div className="fl-field"><label htmlFor="b-pages">Pages</label><input id="b-pages" type="number" min="1" className="fl-input" value={form.pages} onChange={set("pages")} /></div>
          <div className="fl-field"><label htmlFor="b-year">Publication year</label><input id="b-year" type="number" min="1000" max="2200" className="fl-input" value={form.publicationYear} onChange={set("publicationYear")} /></div>
        </div>
        <div className="fl-field"><label htmlFor="b-desc">Description</label><textarea id="b-desc" className="fl-textarea" value={form.description} onChange={set("description")} maxLength={5000} /></div>
        <div className="fl-field">
          <label htmlFor="b-image">Cover image</label>
          <input id="b-image" className="fl-input" placeholder="Paste an image URL (https://...)" value={form.image.startsWith("data:") ? "" : form.image} onChange={set("image")} />
          <div className="fl-hint">…or upload a file (PNG, JPG, WEBP, GIF under 400 KB):</div>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={onFile} className="mt-1" aria-label="Upload cover image" />
          {form.image && (
            <div className="d-flex align-items-center gap-3 mt-2">
              <div className="fl-thumb" style={{ width: 56, height: 74 }}><img src={form.image} alt="Cover preview" /></div>
              <button type="button" className="fl-btn fl-btn-outline fl-btn-sm" onClick={() => setForm((f) => ({ ...f, image: "" }))}>Remove image</button>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
}
