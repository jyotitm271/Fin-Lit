import { useEffect, useState } from "react";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import PageLoader from "../../components/common/PageLoader";
import { GrievancePill } from "../../components/customer/Pills";
import { grievancesApi, ordersApi } from "../../api";
import { apiError } from "../../api/client";
import { formatDateTime } from "../../utils/format";
import "../../styles/shop.css";

const CATEGORIES = ["Order", "Payment", "Delivery", "Book Quality", "Account", "Other"];

export default function Grievances() {
  const [items, setItems] = useState(null);
  const [orders, setOrders] = useState([]);
  const [form, setForm] = useState({ category: "Order", orderId: "", subject: "", message: "" });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    grievancesApi.list().then((r) => !cancelled && setItems(r.grievances)).catch((e) => { if (!cancelled) { setError(apiError(e)); setItems([]); } });
    ordersApi.list().then((r) => !cancelled && setOrders(r.orders)).catch(() => {});
    return () => { cancelled = true; };
  }, []);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function submit(e) {
    e.preventDefault();
    setError("");
    setNotice("");
    if (form.subject.trim().length < 3) return setError("Please enter a short subject.");
    if (form.message.trim().length < 10) return setError("Please describe the problem in at least 10 characters.");
    setBusy(true);
    try {
      const res = await grievancesApi.create({
        category: form.category, subject: form.subject.trim(), message: form.message.trim(), orderId: form.orderId || undefined,
      });
      setItems((list) => [res.grievance, ...(list || [])]);
      setForm({ category: "Order", orderId: "", subject: "", message: "" });
      setNotice(`${res.message} Your reference is ${res.grievance.id}.`);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page-shop">
      <Navbar />
      <section className="shop-section">
        <div className="container">
          <h1 className="shop-title">Grievances</h1>
          <p className="shop-sub">Tell us if something went wrong. We will respond here.</p>

          <div className="row g-4">
            <div className="col-lg-5">
              <div className="shop-card">
                <h2>Submit a complaint</h2>
                {error && <div className="shop-alert error" role="alert">{error}</div>}
                {notice && <div className="shop-alert success">{notice}</div>}
                <form onSubmit={submit} noValidate>
                  <div className="shop-field">
                    <label htmlFor="g-cat">Category</label>
                    <select id="g-cat" className="shop-input" value={form.category} onChange={set("category")}>
                      {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </div>
                  <div className="shop-field">
                    <label htmlFor="g-order">Related order (optional)</label>
                    <select id="g-order" className="shop-input" value={form.orderId} onChange={set("orderId")}>
                      <option value="">None</option>
                      {orders.map((o) => <option key={o.orderId} value={o.orderId}>{o.orderId}</option>)}
                    </select>
                  </div>
                  <div className="shop-field"><label htmlFor="g-subject">Subject</label><input id="g-subject" className="shop-input" maxLength={150} value={form.subject} onChange={set("subject")} /></div>
                  <div className="shop-field"><label htmlFor="g-message">Message</label><textarea id="g-message" className="shop-input" maxLength={3000} value={form.message} onChange={set("message")} placeholder="Describe what happened." /></div>
                  <button type="submit" className="shop-btn primary block" disabled={busy}><i className="bi bi-send"></i> {busy ? "Submitting..." : "Submit complaint"}</button>
                </form>
              </div>
            </div>

            <div className="col-lg-7">
              <h2 style={{ fontFamily: "Sora, sans-serif", fontSize: 20, marginBottom: 16 }}>My complaints</h2>
              {items === null ? (
                <PageLoader text="Loading..." />
              ) : !items.length ? (
                <div className="shop-card shop-empty"><i className="bi bi-chat-left-text"></i><h3>No complaints yet</h3><p>Complaints you submit will appear here with our replies.</p></div>
              ) : (
                items.map((g) => (
                  <div className="shop-card" key={g.id}>
                    <div className="d-flex justify-content-between gap-2 flex-wrap mb-2">
                      <div><strong>{g.subject}</strong><div style={{ fontSize: 12, color: "#817d8f" }}>{g.id} · {g.category}{g.orderId && ` · Order ${g.orderId}`} · {formatDateTime(g.createdAt)}</div></div>
                      <GrievancePill status={g.status} />
                    </div>
                    <p style={{ whiteSpace: "pre-wrap", color: "#3d3a4d", fontSize: 14 }}>{g.message}</p>
                    {g.response ? (
                      <div className="shop-alert info mb-0"><strong>Response from FinLit{g.respondedAt ? ` · ${formatDateTime(g.respondedAt)}` : ""}</strong><div style={{ whiteSpace: "pre-wrap" }}>{g.response}</div></div>
                    ) : (
                      <div className="shop-hint">We have not replied yet.</div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </section>
      <Footer variant="simple" />
    </div>
  );
}
