import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import PageLoader from "../../components/common/PageLoader";
import { OrderPill, PaymentPill } from "../../components/customer/Pills";
import { ordersApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { formatDate, formatDateTime } from "../../utils/format";
import "../../styles/shop.css";

const STEPS = [
  { status: "Processing", icon: "bi-box-seam", label: "Processing" },
  { status: "Shipped", icon: "bi-send", label: "Shipped" },
  { status: "Out for Delivery", icon: "bi-truck", label: "Out for Delivery" },
  { status: "Delivered", icon: "bi-house-check", label: "Delivered" },
];

export default function OrderTracking() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const orderId = params.get("order");
  const [orders, setOrders] = useState(null);
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  // The list feeds the "choose an order" selector, and the default when no order is given.
  useEffect(() => {
    let cancelled = false;
    ordersApi
      .list()
      .then(({ orders: list }) => {
        if (cancelled) return;
        setOrders(list);
        if (!orderId && list.length) navigate(`/order-tracking?order=${encodeURIComponent(list[0].orderId)}`, { replace: true });
      })
      .catch((e) => !cancelled && (setError(apiError(e)), setOrders([])));
    return () => { cancelled = true; };
  }, [orderId, navigate]);

  useEffect(() => {
    if (!orderId) return undefined;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOrder(null);
    setError("");
    ordersApi
      .get(orderId)
      .then((res) => !cancelled && setOrder(res.order))
      .catch((e) => !cancelled && setError(apiError(e, "Order not found.")));
    return () => { cancelled = true; };
  }, [orderId]);

  const wrap = (children) => (
    <div className="page-shop">
      <Navbar />
      <section className="shop-section"><div className="container">
        <h1 className="shop-title">Track Your Order</h1>
        <p className="shop-sub">Follow your books from processing to your doorstep.</p>
        {children}
      </div></section>
      <Footer variant="simple" />
    </div>
  );

  if (orders === null) return (<div className="page-shop"><Navbar /><PageLoader text="Loading your orders..." /></div>);

  if (!orders.length) {
    return wrap(
      <div className="shop-card shop-empty">
        <i className="bi bi-truck"></i>
        <h3>No orders to track</h3>
        <p>Once you place an order you can follow it here.</p>
        <Link to="/books" className="shop-btn primary">Browse Books</Link>
      </div>
    );
  }

  // First time each status was reached (from the real tracking history).
  const reached = {};
  (order?.history || []).forEach((h) => { if (!reached[h.status]) reached[h.status] = h.date; });
  const cancelled = order?.orderStatus === "Cancelled";
  const currentIndex = order ? STEPS.findIndex((s) => s.status === order.orderStatus) : -1;

  return wrap(
    <>
      <div className="shop-card">
        <div className="shop-field mb-0" style={{ maxWidth: 420 }}>
          <label htmlFor="pick-order">Order</label>
          <select id="pick-order" className="shop-input" value={orderId || ""} onChange={(e) => setParams({ order: e.target.value })}>
            {orders.map((o) => <option key={o.orderId} value={o.orderId}>{o.orderId} · {formatDate(o.orderDate)} · {money(o.total)}</option>)}
          </select>
        </div>
      </div>

      {error && <div className="shop-alert error">{error}</div>}
      {!order && !error && <PageLoader text="Loading order..." />}

      {order && (
        <>
          <div className="shop-card">
            <div className="d-flex flex-wrap gap-3 justify-content-between align-items-center mb-3">
              <div><h2 className="mb-1">{order.orderId}</h2><span style={{ color: "#817d8f", fontSize: 14 }}>Placed {formatDateTime(order.orderDate)} · {order.itemCount} book{order.itemCount === 1 ? "" : "s"} · {money(order.total)}</span></div>
              <div className="d-flex gap-2 align-items-center"><PaymentPill status={order.paymentStatus} /><OrderPill status={order.orderStatus} /></div>
            </div>

            {cancelled ? (
              <div className="shop-alert error mb-0"><i className="bi bi-x-circle me-1"></i> This order was cancelled{reached.Cancelled ? ` on ${formatDate(reached.Cancelled)}` : ""}.</div>
            ) : (
              <>
                {order.paymentStatus !== "Paid" && (
                  <div className="shop-alert warn">
                    <i className="bi bi-hourglass-split me-1"></i> Your order will be shipped after the store verifies your payment.{" "}
                    <Link to={`/payment?order=${encodeURIComponent(order.orderId)}`}>Go to payment</Link>
                  </div>
                )}
                <div className="track">
                  {STEPS.map((s, i) => (
                    <div key={s.status} className={"track-step" + (i <= currentIndex ? " done" : "") + (i === currentIndex ? " current" : "")}>
                      <div className="track-dot"><i className={"bi " + s.icon}></i></div>
                      <div><strong>{s.label}</strong><small>{reached[s.status] ? formatDateTime(reached[s.status]) : "Pending"}</small></div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div className="row g-4">
            <div className="col-lg-6">
              <div className="shop-card">
                <h3>Updates</h3>
                <ul className="history">
                  {order.history.map((h, i) => (
                    <li key={i}><span className="dot"></span><div><strong>{h.status}</strong> <span style={{ color: "#817d8f", fontSize: 12 }}>· {formatDateTime(h.date)}</span>{h.note && <div style={{ color: "#625f70" }}>{h.note}</div>}</div></li>
                  ))}
                </ul>
              </div>
            </div>
            <div className="col-lg-6">
              <div className="shop-card">
                <h3>Delivery details</h3>
                <p className="mb-2">{order.delivery.fullName}<br />{order.delivery.address}, {order.delivery.city}<br />{order.delivery.phone}</p>
                {order.delivery.notes && <p style={{ color: "#625f70" }}>Note: {order.delivery.notes}</p>}
                <div className="d-flex gap-2 flex-wrap mt-3">
                  {order.paymentStatus === "Paid" && <Link to={`/receipt?order=${encodeURIComponent(order.orderId)}`} className="shop-btn outline sm"><i className="bi bi-receipt"></i> Receipt</Link>}
                  <Link to="/grievances" className="shop-btn outline sm"><i className="bi bi-chat-left-text"></i> Report a problem</Link>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
