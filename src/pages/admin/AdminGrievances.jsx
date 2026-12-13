import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import Modal from "../../components/common/Modal";
import { GrievanceBadge } from "../../components/common/badges";
import { adminApi } from "../../api";
import { apiError } from "../../api/client";
import { formatDateTime } from "../../utils/format";
import "../../styles/admin-manage.css";
import "../../styles/admin-shared.css";

export default function AdminGrievances() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [openItem, setOpenItem] = useState(null);

  const load = useCallback(async () => {
    try {
      setItems((await adminApi.grievances()).grievances);
      setError("");
    } catch (e) {
      setError(apiError(e, "Could not load complaints."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const count = (s) => items.filter((g) => g.status === s).length;
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter(
      (g) =>
        (statusFilter === "All" || g.status === statusFilter) &&
        (g.id.toLowerCase().includes(q) || g.subject.toLowerCase().includes(q) || g.customerName.toLowerCase().includes(q) || g.customerEmail.toLowerCase().includes(q))
    );
  }, [items, search, statusFilter]);

  return (
    <AdminLayout pageClass="page-admin-manage" title="Grievances" subtitle="Review customer complaints and respond to them.">
      {error && <div className="fl-alert fl-alert-error">{error}</div>}
      {notice && <div className="fl-alert fl-alert-success">{notice}</div>}

      <div className="stats-grid">
        <AdminCard icon="bi-chat-left-text" label="Total Complaints" value={items.length} />
        <AdminCard icon="bi-hourglass-split" label="Pending" value={count("Pending")} />
        <AdminCard icon="bi-arrow-repeat" label="In Progress" value={count("In Progress")} />
        <AdminCard icon="bi-check-circle" label="Resolved" value={count("Resolved")} />
      </div>

      <div className="filter-card">
        <div className="filter-row">
          <div className="search-box">
            <i className="bi bi-search"></i>
            <input type="text" placeholder="Search ID, subject or customer..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Status</option>
            <option>Pending</option>
            <option>In Progress</option>
            <option>Resolved</option>
          </select>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <h2>Customer Complaints</h2>
          <span className="count-label">{filtered.length + (filtered.length === 1 ? " complaint" : " complaints")}</span>
        </div>
        <div className="table-responsive">
          <table>
            <thead><tr><th>ID</th><th>Customer</th><th>Category</th><th>Subject</th><th>Submitted</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="7"><div className="empty-state">Loading complaints...</div></td></tr>
              ) : !filtered.length ? (
                <tr><td colSpan="7"><div className="empty-state"><i className="bi bi-chat-left-text"></i><strong>No complaints found</strong><div>Customer complaints will appear here.</div></div></td></tr>
              ) : (
                filtered.map((g) => (
                  <tr key={g.id}>
                    <td><span className="reference">{g.id}</span></td>
                    <td><div className="customer-name">{g.customerName}</div><div className="customer-email">{g.customerEmail}</div></td>
                    <td><span className="method-badge">{g.category}</span></td>
                    <td>{g.subject}</td>
                    <td>{formatDateTime(g.createdAt)}</td>
                    <td><GrievanceBadge status={g.status} /></td>
                    <td><button className="fl-btn fl-btn-light fl-btn-sm" onClick={() => setOpenItem(g)}><i className="bi bi-reply"></i> Open</button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {openItem && (
        <RespondDialog
          grievance={openItem}
          onClose={() => setOpenItem(null)}
          onSaved={(message) => { setOpenItem(null); setNotice(message); load(); }}
        />
      )}
    </AdminLayout>
  );
}

function RespondDialog({ grievance: g, onClose, onSaved }) {
  const [status, setStatus] = useState(g.status);
  const [response, setResponse] = useState(g.response || "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await adminApi.respondGrievance(g.id, { status, response: response.trim() });
      onSaved(`Complaint ${g.id} updated.`);
    } catch (err) {
      setError(apiError(err));
      setBusy(false);
    }
  }

  return (
    <Modal
      wide
      title={`Complaint ${g.id}`}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="fl-btn fl-btn-outline" onClick={onClose}>Close</button>
          <button type="submit" form="grievance-form" className="fl-btn fl-btn-primary" disabled={busy}>{busy ? "Saving..." : "Save"}</button>
        </>
      }
    >
      <dl className="fl-kv">
        <dt>Customer</dt><dd>{g.customerName} ({g.customerEmail})</dd>
        <dt>Category</dt><dd>{g.category}</dd>
        {g.orderId && (<><dt>Related order</dt><dd>{g.orderId}</dd></>)}
        <dt>Submitted</dt><dd>{formatDateTime(g.createdAt)}</dd>
        <dt>Subject</dt><dd><strong>{g.subject}</strong></dd>
        <dt>Message</dt><dd style={{ whiteSpace: "pre-wrap" }}>{g.message}</dd>
      </dl>
      {error && <div className="fl-alert fl-alert-error">{error}</div>}
      <form id="grievance-form" onSubmit={submit}>
        <div className="fl-field">
          <label htmlFor="g-status">Status</label>
          <select id="g-status" className="fl-select" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option>Pending</option>
            <option>In Progress</option>
            <option>Resolved</option>
          </select>
        </div>
        <div className="fl-field">
          <label htmlFor="g-response">Response to the customer</label>
          <textarea id="g-response" className="fl-textarea" value={response} onChange={(e) => setResponse(e.target.value)} maxLength={3000} />
          <div className="fl-hint">A response is required before marking a complaint as Resolved.{g.respondedAt && ` Last responded ${formatDateTime(g.respondedAt)}.`}</div>
        </div>
      </form>
    </Modal>
  );
}
