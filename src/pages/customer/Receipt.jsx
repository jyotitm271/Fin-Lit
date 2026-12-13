import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import PageLoader from "../../components/common/PageLoader";
import { ordersApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { formatDate, formatDateTime } from "../../utils/format";
import "../../styles/shop.css";

// Everything on the receipt is read from the stored order and payment records.
export default function Receipt() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const orderId = params.get("order");
  const [receipt, setReceipt] = useState(null);
  const [state, setState] = useState("loading"); // loading | ready | none | error
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    if (orderId) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setState("loading");
      ordersApi
        .receipt(orderId)
        .then((res) => { if (!cancelled) { setReceipt(res.receipt); setState("ready"); } })
        .catch((e) => { if (!cancelled) { setError(apiError(e, "Receipt not found.")); setState("error"); } });
      return () => { cancelled = true; };
    }
    // Footer link /receipt: open the newest paid order's receipt.
    ordersApi
      .list()
      .then(({ orders }) => {
        if (cancelled) return;
        const paid = orders.find((o) => o.paymentStatus === "Paid");
        if (paid) navigate(`/receipt?order=${encodeURIComponent(paid.orderId)}`, { replace: true });
        else setState("none");
      })
      .catch((e) => { if (!cancelled) { setError(apiError(e)); setState("error"); } });
    return () => { cancelled = true; };
  }, [orderId, navigate]);

  const wrap = (children) => (
    <div className="page-shop">
      <Navbar />
      <section className="shop-section"><div className="container">{children}</div></section>
      <Footer variant="simple" />
    </div>
  );

  if (state === "loading") return (<div className="page-shop"><Navbar /><PageLoader text="Loading receipt..." /></div>);
  if (state === "none") {
    return wrap(
      <div className="shop-card shop-empty">
        <i className="bi bi-receipt"></i>
        <h3>No receipts yet</h3>
        <p>A receipt is issued once the store has verified your payment.</p>
        <Link to="/orders" className="shop-btn primary">View my orders</Link>
      </div>
    );
  }
  if (state === "error") {
    return wrap(
      <div className="shop-card shop-empty">
        <i className="bi bi-exclamation-triangle"></i>
        <h3>Receipt unavailable</h3>
        <p>{error}</p>
        <Link to="/orders" className="shop-btn primary">View my orders</Link>
      </div>
    );
  }

  const r = receipt;
  return wrap(
    <>
      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3 no-print" style={{ maxWidth: 780, margin: "0 auto" }}>
        <Link to="/orders" className="shop-btn outline sm"><i className="bi bi-arrow-left"></i> My orders</Link>
        <button className="shop-btn primary sm" onClick={() => window.print()}><i className="bi bi-printer"></i> Print / Save as PDF</button>
      </div>

      {!r.isPaid && (
        <div className="shop-alert warn no-print" style={{ maxWidth: 780, margin: "0 auto 16px" }}>
          <i className="bi bi-hourglass-split me-1"></i> Payment has not been verified yet, so this is an order summary, not a payment receipt.{" "}
          <Link to={`/payment?order=${encodeURIComponent(r.orderId)}`}>Go to payment</Link>
        </div>
      )}

      <div className="receipt">
        <div className="receipt-head">
          <div className="receipt-brand">
            <img src="/images/book logo.jpg" alt="" onError={(e) => { e.currentTarget.style.display = "none"; }} />
            <div><strong>FinLit</strong><span style={{ color: "#817d8f", fontSize: 13 }}>{r.merchantName}</span></div>
          </div>
          <div className="receipt-no">
            <small>{r.isPaid ? "Receipt No." : "Order summary"}</small>
            <strong>{r.receiptNumber || r.orderId}</strong>
            {r.issuedAt && <small>Issued {formatDateTime(r.issuedAt)}</small>}
          </div>
        </div>

        <div className="receipt-grid">
          <div><h4>Order</h4><p><strong>{r.orderId}</strong><br />Placed {formatDateTime(r.orderDate)}<br />Delivery status: {r.orderStatus}</p></div>
          <div><h4>Billed to</h4><p><strong>{r.customer.name}</strong><br />{r.customer.email}{r.customer.phone && <><br />{r.customer.phone}</>}</p></div>
          <div><h4>Delivery address</h4><p>{r.delivery.fullName}<br />{r.delivery.address}, {r.delivery.city}<br />{r.delivery.phone}</p></div>
          <div>
            <h4>Payment</h4>
            <p>{r.payment.method}<br />Ref: {r.payment.reference}{r.payment.transactionId && <><br />Txn: {r.payment.transactionId}</>}{r.payment.verifiedAt && <><br />Verified {formatDate(r.payment.verifiedAt)}</>}</p>
          </div>
        </div>

        <table>
          <thead><tr><th>Book</th><th className="num">Price</th><th className="num">Qty</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {r.items.map((i, idx) => (
              <tr key={idx}><td>{i.name}<br /><small style={{ color: "#817d8f" }}>{i.author}</small></td><td className="num">{money(i.price)}</td><td className="num">{i.quantity}</td><td className="num">{money(i.lineTotal)}</td></tr>
            ))}
          </tbody>
        </table>

        <div className="receipt-total">
          <div className="summary-line"><span>Subtotal</span><span>{money(r.subtotal)}</span></div>
          <div className="summary-line"><span>Delivery</span><span>{r.deliveryCharge ? money(r.deliveryCharge) : "Free"}</span></div>
          <div className="summary-line total"><span>Total</span><span>{money(r.total)}</span></div>
        </div>

        <div className="text-center mt-4">
          <span className={"receipt-stamp" + (r.isPaid ? "" : " pending")}>{r.isPaid ? "PAID" : "PAYMENT " + r.payment.status.toUpperCase()}</span>
        </div>
        <div className="receipt-foot">Thank you for shopping with FinLit.</div>
      </div>
    </>
  );
}
