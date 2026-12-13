import { useCallback, useEffect, useMemo, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import Modal from "../../components/common/Modal";
import { adminApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { formatDateTime } from "../../utils/format";
import "../../styles/admin-payments.css";
import "../../styles/admin-shared.css";

const STATUS_CLASS = { Paid: "status-paid", Failed: "status-failed" };

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dialog, setDialog] = useState(null); // { mode: "verify" | "reject", payment }

  const load = useCallback(async () => {
    try {
      const res = await adminApi.payments();
      setPayments(res.payments);
      setError("");
    } catch (e) {
      setError(apiError(e, "Could not load payments."));
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const paid = payments.filter((p) => p.status === "Paid");
  const pending = payments.filter((p) => p.status === "Pending");
  const revenue = paid.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments
      .filter((p) => {
        const matchesSearch =
          String(p.reference || "").toLowerCase().includes(q) ||
          String(p.orderId || "").toLowerCase().includes(q) ||
          String(p.userName || "").toLowerCase().includes(q) ||
          String(p.email || "").toLowerCase().includes(q) ||
          String(p.transactionId || "").toLowerCase().includes(q);
        return matchesSearch && (statusFilter === "All" || p.status === statusFilter);
      })
      .sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
  }, [payments, search, statusFilter]);

  return (
    <AdminLayout
      pageClass="page-admin-payments"
      title="Payments"
      subtitle="Monitor customer payments and transaction records."
    >
      {error && <div className="fl-alert fl-alert-error">{error}</div>}
      {notice && <div className="fl-alert fl-alert-success">{notice}</div>}

      <div className="stats-grid">
        <AdminCard icon="bi-credit-card" label="Total Payments" value={payments.length} />
        <AdminCard icon="bi-check-circle" label="Successful Payments" value={paid.length} />
        <AdminCard icon="bi-cash-stack" label="Total Revenue" value={money(revenue)} />
        <AdminCard icon="bi-hourglass-split" label="Pending Payments" value={pending.length} />
      </div>

      <div className="filter-card">
        <div className="filter-row">
          <div className="search-box">
            <i className="bi bi-search"></i>
            <input
              type="text"
              placeholder="Search reference, order, customer or transaction ID..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <select className="filter-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="All">All Status</option>
            <option value="Paid">Paid</option>
            <option value="Pending">Pending</option>
            <option value="Failed">Failed</option>
          </select>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <h2>Payment Transactions</h2>
          <span className="payment-count">{filtered.length + (filtered.length === 1 ? " payment" : " payments")}</span>
        </div>

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Payment Reference</th>
                <th>Order</th>
                <th>Customer</th>
                <th>Amount</th>
                <th>Method</th>
                <th>Status</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan="8"><div className="empty-state">Loading payments...</div></td></tr>
              ) : !filtered.length ? (
                <tr>
                  <td colSpan="8">
                    <div className="empty-state">
                      <i className="bi bi-credit-card-2-front"></i>
                      <strong>No payment records found</strong>
                      <div>Payment transactions will appear here after customers complete checkout.</div>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.reference}>
                    <td><span className="reference">{p.reference}</span></td>
                    <td><span className="order-id">{p.orderId}</span></td>
                    <td>
                      <div className="customer-name">{p.userName || "Customer"}</div>
                      <div className="customer-email">{p.email || "-"}</div>
                    </td>
                    <td><span className="amount">{money(p.amount)}</span></td>
                    <td><span className="method-badge">{p.method}</span></td>
                    <td>
                      <span className={"status-badge " + (STATUS_CLASS[p.status] || "status-pending")}>{p.status}</span>
                      {p.status === "Pending" && (
                        <div className="customer-email">
                          {p.transactionId ? "Txn: " + p.transactionId : "Customer has not sent proof yet"}
                        </div>
                      )}
                      {p.status === "Paid" && p.transactionId && <div className="customer-email">Txn: {p.transactionId}</div>}
                      {p.status === "Failed" && p.adminNote && <div className="customer-email">{p.adminNote}</div>}
                    </td>
                    <td>{formatDateTime(p.date)}</td>
                    <td>
                      {p.status === "Pending" && p.orderStatus !== "Cancelled" ? (
                        <div className="fl-actions">
                          <button className="fl-btn fl-btn-success fl-btn-sm" onClick={() => setDialog({ mode: "verify", payment: p })}>
                            <i className="bi bi-check2-circle"></i> Verify
                          </button>
                          <button className="fl-btn fl-btn-danger fl-btn-sm" onClick={() => setDialog({ mode: "reject", payment: p })}>
                            <i className="bi bi-x-circle"></i> Reject
                          </button>
                        </div>
                      ) : (
                        <span className="customer-email">-</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {dialog && (
        <PaymentDialog
          {...dialog}
          onClose={() => setDialog(null)}
          onDone={(message) => {
            setDialog(null);
            setNotice(message);
            load();
          }}
        />
      )}
    </AdminLayout>
  );
}

// Verifying means: "I checked my bank / wallet statement and this money really arrived."
function PaymentDialog({ mode, payment, onClose, onDone }) {
  const [transactionId, setTransactionId] = useState(payment.transactionId || "");
  const [amountReceived, setAmountReceived] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "verify") {
        await adminApi.verifyPayment(payment.reference, { transactionId: transactionId.trim(), amountReceived: Number(amountReceived), note: note.trim() });
        onDone(`Payment ${payment.reference} verified. The receipt is now available to the customer.`);
      } else {
        await adminApi.rejectPayment(payment.reference, { note: note.trim() });
        onDone(`Payment ${payment.reference} rejected. The order was cancelled and the stock returned.`);
      }
    } catch (err) {
      setError(apiError(err));
      setBusy(false);
    }
  }

  return (
    <Modal
      title={mode === "verify" ? "Verify payment" : "Reject payment"}
      onClose={onClose}
      footer={
        <>
          <button type="button" className="fl-btn fl-btn-outline" onClick={onClose}>Cancel</button>
          <button type="submit" form="payment-dialog-form" className={"fl-btn " + (mode === "verify" ? "fl-btn-primary" : "fl-btn-danger")} disabled={busy}>
            {busy ? "Saving..." : mode === "verify" ? "Confirm payment received" : "Reject payment"}
          </button>
        </>
      }
    >
      <dl className="fl-kv">
        <dt>Reference</dt><dd>{payment.reference}</dd>
        <dt>Order</dt><dd>{payment.orderId}</dd>
        <dt>Customer</dt><dd>{payment.userName} ({payment.email})</dd>
        <dt>Amount due</dt><dd><strong>{money(payment.amount)}</strong></dd>
        {payment.payerNote && (<><dt>Customer note</dt><dd>{payment.payerNote}</dd></>)}
      </dl>

      {error && <div className="fl-alert fl-alert-error">{error}</div>}

      <form id="payment-dialog-form" onSubmit={submit}>
        {mode === "verify" ? (
          <>
            <div className="fl-alert fl-alert-info">
              Only confirm after you have checked your bank or wallet statement and seen this payment.
            </div>
            <div className="fl-field">
              <label htmlFor="txn">Transaction ID from your statement</label>
              <input id="txn" className="fl-input" value={transactionId} onChange={(e) => setTransactionId(e.target.value)} required minLength={4} />
              {!payment.transactionId && <div className="fl-hint">The customer has not sent a transaction ID. Enter the one you found.</div>}
            </div>
            <div className="fl-field">
              <label htmlFor="amt">Amount you received (Rs.)</label>
              <input id="amt" type="number" min="0" step="0.01" className="fl-input" value={amountReceived} onChange={(e) => setAmountReceived(e.target.value)} required />
              <div className="fl-hint">Must equal {money(payment.amount)}. If it differs, reject the payment instead.</div>
            </div>
            <div className="fl-field">
              <label htmlFor="note">Note (optional)</label>
              <input id="note" className="fl-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} />
            </div>
          </>
        ) : (
          <div className="fl-field">
            <label htmlFor="reason">Reason for rejecting</label>
            <textarea id="reason" className="fl-textarea" value={note} onChange={(e) => setNote(e.target.value)} required minLength={3} maxLength={255} />
            <div className="fl-hint">The order will be cancelled and its books returned to stock.</div>
          </div>
        )}
      </form>
    </Modal>
  );
}
