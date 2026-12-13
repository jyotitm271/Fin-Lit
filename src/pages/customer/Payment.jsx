import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import PageLoader from "../../components/common/PageLoader";
import { PaymentPill } from "../../components/customer/Pills";
import { ordersApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { formatDateTime } from "../../utils/format";
import "../../styles/shop.css";

const POLL_MS = 15000;

export default function Payment() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const orderId = params.get("order");
  const [data, setData] = useState(null); // { payment, qr, merchantName }
  const [state, setState] = useState("loading"); // loading | ready | none | error
  const [error, setError] = useState("");
  const [txn, setTxn] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      setData(await ordersApi.getPayment(orderId));
      setState("ready");
    } catch (e) {
      setError(apiError(e, "Could not load this payment."));
      setState("error");
    }
  }, [orderId]);

  // Footer link /payment has no order: jump to the newest order that still needs paying.
  useEffect(() => {
    let cancelled = false;
    if (orderId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      load();
      return undefined;
    }
    ordersApi
      .list()
      .then(({ orders }) => {
        if (cancelled) return;
        const open = orders.find((o) => o.paymentStatus === "Pending" && o.orderStatus !== "Cancelled");
        if (open) navigate(`/payment?order=${encodeURIComponent(open.orderId)}`, { replace: true });
        else setState("none");
      })
      .catch((e) => { if (!cancelled) { setError(apiError(e)); setState("error"); } });
    return () => { cancelled = true; };
  }, [orderId, load, navigate]);

  // While the store has not verified yet, quietly re-check the status.
  const status = data?.payment.status;
  const submitted = !!data?.payment.submittedAt;
  useEffect(() => {
    if (status !== "Pending" || !submitted) return undefined;
    const t = setInterval(load, POLL_MS);
    return () => clearInterval(t);
  }, [status, submitted, load]);

  async function submitProof(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    if (txn.trim().length < 4) return setError("Please enter the transaction ID from your payment app.");
    setBusy(true);
    try {
      const res = await ordersApi.submitPayment(orderId, { transactionId: txn.trim(), note: note.trim() });
      setData(res);
      setMessage(res.message);
      setTxn("");
      setNote("");
    } catch (err) {
      setError(apiError(err));
    } finally {
      setBusy(false);
    }
  }

  const wrap = (children) => (
    <div className="page-shop">
      <Navbar />
      <section className="shop-section"><div className="container">{children}</div></section>
      <Footer variant="simple" />
    </div>
  );

  if (state === "loading") return (<div className="page-shop"><Navbar /><PageLoader text="Loading payment..." /></div>);
  if (state === "none") {
    return wrap(
      <div className="shop-card shop-empty">
        <i className="bi bi-qr-code"></i>
        <h3>No payment is due</h3>
        <p>You have no orders waiting for payment.</p>
        <Link to="/orders" className="shop-btn primary">View my orders</Link>
      </div>
    );
  }
  if (state === "error" && !data) {
    return wrap(
      <div className="shop-card shop-empty">
        <i className="bi bi-exclamation-triangle"></i>
        <h3>Payment unavailable</h3>
        <p>{error}</p>
        <Link to="/orders" className="shop-btn primary">View my orders</Link>
      </div>
    );
  }

  const { payment, qr, merchantName } = data;

  return wrap(
    <>
      <h1 className="shop-title">QR Payment</h1>
      <p className="shop-sub">Order <strong>{payment.orderId}</strong> · Status: <PaymentPill status={payment.status} /></p>

      {payment.status === "Paid" && (
        <div className="shop-alert success">
          <i className="bi bi-check-circle me-1"></i> Payment verified on {formatDateTime(payment.verifiedAt)}. Thank you!{" "}
          <Link to={`/receipt?order=${encodeURIComponent(payment.orderId)}`}>View receipt</Link> ·{" "}
          <Link to={`/order-tracking?order=${encodeURIComponent(payment.orderId)}`}>Track order</Link>
        </div>
      )}
      {payment.status === "Failed" && (
        <div className="shop-alert error">
          <i className="bi bi-x-circle me-1"></i> This payment was not accepted{payment.adminNote ? `: ${payment.adminNote}` : "."} The order has been cancelled.{" "}
          <Link to="/books">Place a new order</Link>
        </div>
      )}
      {payment.status === "Pending" && submitted && (
        <div className="shop-alert info">
          <i className="bi bi-hourglass-split me-1"></i> We received your transaction ID (<strong>{payment.transactionId}</strong>) on {formatDateTime(payment.submittedAt)}.
          The store is checking its account. This page updates automatically once the payment is verified.
        </div>
      )}
      {message && <div className="shop-alert success">{message}</div>}

      <div className="row g-4">
        <div className="col-lg-5">
          <div className="shop-card qr-box">
            {qr.imageUrl && <img src={qr.imageUrl} alt={qr.source === "merchant" ? `${merchantName} payment QR code` : "Payment details QR code"} />}
            <div className="qr-amount">{money(payment.amount)}</div>
            <div className="qr-ref">{payment.reference}</div>
            <p className="shop-hint mt-3 mb-0">
              {qr.source === "merchant"
                ? `Scan with your mobile banking or wallet app to pay ${merchantName}.`
                : "This QR holds the payment details (merchant, reference and amount)."}
            </p>
          </div>
        </div>

        <div className="col-lg-7">
          <div className="shop-card">
            <h2>How to pay</h2>
            <ol className="pay-steps">
              <li>Pay exactly <strong>{money(payment.amount)}</strong> to <strong>{merchantName}</strong> using your payment app.</li>
              <li>Write the reference <strong>{payment.reference}</strong> in the remarks, if your app allows it.</li>
              <li>Enter the <strong>transaction ID</strong> from your payment confirmation below.</li>
              <li>The store verifies the payment, then your receipt is issued and your order is prepared for delivery.</li>
            </ol>
          </div>

          {payment.status === "Pending" && (
            <div className="shop-card">
              <h2>{submitted ? "Update payment details" : "I have paid"}</h2>
              {error && <div className="shop-alert error" role="alert">{error}</div>}
              <form onSubmit={submitProof} noValidate>
                <div className="shop-field">
                  <label htmlFor="txn">Transaction ID</label>
                  <input id="txn" className="shop-input" value={txn} onChange={(e) => setTxn(e.target.value)} placeholder="e.g. 2611ABC123456" maxLength={100} />
                </div>
                <div className="shop-field">
                  <label htmlFor="pnote">Note (optional)</label>
                  <input id="pnote" className="shop-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={255} placeholder="e.g. Paid from Himalayan Bank at 3:40 pm" />
                </div>
                <button type="submit" className="shop-btn primary" disabled={busy}>
                  <i className="bi bi-send-check"></i> {busy ? "Sending..." : submitted ? "Update details" : "Send payment details"}
                </button>
                <div className="shop-hint mt-2">Sending the transaction ID does not complete the payment. Only the store can confirm it after checking its account.</div>
              </form>
            </div>
          )}

          <Link to="/orders" className="shop-btn outline"><i className="bi bi-bag"></i> My orders</Link>
        </div>
      </div>
    </>
  );
}
