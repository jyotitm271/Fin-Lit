import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import Modal from "../../components/common/Modal";
import { OrderBadge, PaymentBadge } from "../../components/common/badges";
import { adminApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { formatDate, formatDateTime } from "../../utils/format";
import "../../styles/admin-manage.css";
import "../../styles/admin-shared.css";

const FLOW = ["Processing", "Shipped", "Out for Delivery", "Delivered"];

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [openId, setOpenId] = useState(null);

  const load = useCallback(async () => {
    try {
      setOrders((await adminApi.orders()).orders);
      setError("");
    } catch (e) {
      setError(apiError(e, "Could not load orders."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (statusFilter === "All" || o.orderStatus === statusFilter) &&
        (o.orderId.toLowerCase().includes(q) ||
          String(o.userName).toLowerCase().includes(q) ||
          String(o.email).toLowerCase().includes(q) ||
          String(o.paymentReference).toLowerCase().includes(q))
    );
  }, [orders, search, statusFilter]);

  const awaiting = orders.filter((o) => o.paymentStatus === "Pending" && o.orderStatus !== "Cancelled").length;
  const inTransit = orders.filter((o) => o.orderStatus === "Shipped" || o.orderStatus === "Out for Delivery").length;
  const delivered = orders.filter((o) => o.orderStatus === "Delivered").length;

  return (
    <AdminLayout pageClass="page-admin-manage" title="Orders" subtitle="Track customer orders and update delivery status.">
      {error && <div className="fl-alert fl-alert-error">{error}</div>}
      {notice && <div className="fl-alert fl-alert-success">{notice}</div>}

      <div className="stats-grid">
        <AdminCard icon="bi-bag-check" label="Total Orders" value={orders.length} />
        <AdminCard icon="bi-hourglass-split" label="Awaiting Payment" value={awaiting} />
        <AdminCard icon="bi-truck" label="In Transit" value={inTransit} />
        <AdminCard icon="bi-check2-circle" label="Delivered" value={delivered} />
      </div>

      <div className="filter-card">
        <div className="filter-row">
          <div className="search-box">
            <i className="bi bi-search"></i>
            <input type="text" placeholder="Search order ID, customer or payment reference..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Status</option>
            {[...FLOW, "Cancelled"].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <h2>Customer Orders</h2>
          <span className="count-label">{filtered.length + (filtered.length === 1 ? " order" : " orders")}</span>
        </div>
        <div className="table-responsive">
          <table>
            <thead>
              <tr><th>Order</th><th>Customer</th><th>Date</th><th>Books</th><th>Total</th><th>Payment</th><th>Delivery</th><th>Action</th></tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="8"><div className="empty-state">Loading orders...</div></td></tr>
              ) : !filtered.length ? (
                <tr><td colSpan="8"><div className="empty-state"><i className="bi bi-bag-x"></i><strong>No orders found</strong><div>Orders appear here once customers check out.</div></div></td></tr>
              ) : (
                filtered.map((o) => (
                  <tr key={o.orderId}>
                    <td><span className="order-id">{o.orderId}</span></td>
                    <td><div className="customer-name">{o.userName}</div><div className="customer-email">{o.email}</div></td>
                    <td>{formatDate(o.orderDate)}</td>
                    <td>{o.itemCount}</td>
                    <td><span className="amount">{money(o.total)}</span></td>
                    <td><PaymentBadge status={o.paymentStatus} /></td>
                    <td><OrderBadge status={o.orderStatus} /></td>
                    <td><button className="fl-btn fl-btn-light fl-btn-sm" onClick={() => setOpenId(o.orderId)}><i className="bi bi-eye"></i> View / Update</button></td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {openId && (
        <OrderDialog
          orderId={openId}
          onClose={() => setOpenId(null)}
          onChanged={(message) => { setNotice(message); load(); }}
        />
      )}
    </AdminLayout>
  );
}

function OrderDialog({ orderId, onClose, onChanged }) {
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .order(orderId)
      .then((res) => !cancelled && setOrder(res.order))
      .catch((e) => !cancelled && setError(apiError(e)));
    return () => { cancelled = true; };
  }, [orderId]);

  const allowed = order ? FLOW.slice(FLOW.indexOf(order.orderStatus) + 1) : [];
  const blockedReason = !order
    ? ""
    : order.orderStatus === "Cancelled"
    ? "This order was cancelled."
    : order.orderStatus === "Delivered"
    ? "This order has been delivered."
    : order.paymentStatus !== "Paid"
    ? "Verify the payment first. Orders are not shipped until the payment is confirmed."
    : "";

  async function save() {
    setBusy(true);
    setError("");
    try {
      const res = await adminApi.updateOrderStatus(orderId, { status, note: note.trim() });
      setOrder(res.order);
      setStatus("");
      setNote("");
      onChanged(`Order ${orderId} marked as ${res.order.orderStatus}.`);
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Order ${orderId}`} onClose={onClose} wide>
      {error && <div className="fl-alert fl-alert-error">{error}</div>}
      {!order ? (
        !error && <div className="fl-muted">Loading...</div>
      ) : (
        <>
          <dl className="fl-kv">
            <dt>Customer</dt><dd>{order.userName} ({order.email})</dd>
            <dt>Ordered</dt><dd>{formatDateTime(order.orderDate)}</dd>
            <dt>Deliver to</dt><dd>{order.delivery.fullName}, {order.delivery.address}, {order.delivery.city}<br />Phone: {order.delivery.phone}{order.delivery.notes && <><br />Note: {order.delivery.notes}</>}</dd>
            <dt>Payment</dt><dd><PaymentBadge status={order.paymentStatus} /> <span className="fl-muted">{order.payment.reference}{order.payment.transactionId && ` · Txn ${order.payment.transactionId}`}</span></dd>
            <dt>Delivery status</dt><dd><OrderBadge status={order.orderStatus} /></dd>
          </dl>

          <h4 className="fl-section-title">Books</h4>
          {order.items.map((i, idx) => (
            <div className="fl-line" key={idx}>
              <span>{i.name} <span className="fl-muted">× {i.quantity} @ {money(i.price)}</span></span>
              <strong>{money(i.lineTotal)}</strong>
            </div>
          ))}
          <div className="fl-line"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
          <div className="fl-line"><span>Delivery</span><span>{money(order.deliveryCharge)}</span></div>
          <div className="fl-line"><strong>Total</strong><strong>{money(order.total)}</strong></div>

          <h4 className="fl-section-title">Tracking history</h4>
          <ul className="fl-timeline">
            {order.history.map((h, i) => (
              <li key={i}><span className="dot"></span><span><strong>{h.status}</strong> · {formatDateTime(h.date)}{h.note && <span className="fl-muted"> — {h.note}</span>}</span></li>
            ))}
          </ul>

          <h4 className="fl-section-title">Update delivery status</h4>
          {blockedReason ? (
            <div className="fl-alert fl-alert-info">
              {blockedReason}{" "}
              {order.paymentStatus === "Pending" && order.orderStatus !== "Cancelled" && <Link to="/admin/payments">Go to Payments</Link>}
            </div>
          ) : (
            <div className="fl-row">
              <div className="fl-field">
                <label htmlFor="new-status">New status</label>
                <select id="new-status" className="fl-select" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="">Select...</option>
                  {allowed.map((s) => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="fl-field">
                <label htmlFor="status-note">Note (optional)</label>
                <input id="status-note" className="fl-input" value={note} maxLength={255} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Handed to courier" />
              </div>
              <div>
                <button className="fl-btn fl-btn-primary" disabled={!status || busy} onClick={save}>{busy ? "Saving..." : "Update status"}</button>
              </div>
            </div>
          )}
        </>
      )}
    </Modal>
  );
}
