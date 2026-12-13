import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import PageLoader from "../../components/common/PageLoader";
import { OrderPill, PaymentPill } from "../../components/customer/Pills";
import { paymentLabel } from "../../utils/orderLabels";
import { ordersApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { formatDate } from "../../utils/format";
import "../../styles/shop.css";

export default function Orders() {
  const [orders, setOrders] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [open, setOpen] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      setOrders((await ordersApi.list()).orders);
    } catch (e) {
      setError(apiError(e, "Could not load your orders."));
      setOrders([]);
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  async function cancel(order) {
    if (!confirm(`Cancel order ${order.orderId}? The books will be returned to stock.`)) return;
    setBusyId(order.orderId);
    setError("");
    try {
      await ordersApi.cancel(order.orderId);
      setNotice(`Order ${order.orderId} was cancelled.`);
      await load();
    } catch (e) {
      setError(apiError(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="page-shop">
      <Navbar />
      <section className="shop-section">
        <div className="container">
          <h1 className="shop-title">My Orders</h1>
          <p className="shop-sub">Your order history, payments, receipts and delivery progress.</p>

          {error && <div className="shop-alert error">{error}</div>}
          {notice && <div className="shop-alert success">{notice}</div>}

          {orders === null ? (
            <PageLoader text="Loading your orders..." />
          ) : !orders.length ? (
            <div className="shop-card shop-empty">
              <i className="bi bi-bag-x"></i>
              <h3>No orders yet</h3>
              <p>When you buy a book, your order will appear here.</p>
              <Link to="/books" className="shop-btn primary">Browse Books</Link>
            </div>
          ) : (
            orders.map((o) => {
              const awaitingPay = o.paymentStatus === "Pending" && o.orderStatus !== "Cancelled";
              const isOpen = open === o.orderId;
              return (
                <div className="order-card" key={o.orderId}>
                  <div className="order-head">
                    <div><span className="id">{o.orderId}</span><small>Placed {formatDate(o.orderDate)}</small></div>
                    <div><small>Total</small><strong>{money(o.total)}</strong></div>
                    <div><small>Payment</small>{o.orderStatus === "Cancelled" ? <PaymentPill status={o.paymentStatus} /> : <PaymentPill status={o.paymentStatus} />}{awaitingPay && o.payment.submittedAt && <small>Awaiting verification</small>}</div>
                    <div><small>Delivery</small><OrderPill status={o.orderStatus} /></div>
                    <button className="shop-btn outline sm" onClick={() => setOpen(isOpen ? null : o.orderId)} aria-expanded={isOpen}>
                      {isOpen ? "Hide details" : "View details"}
                    </button>
                  </div>

                  {isOpen && (
                    <div className="order-body">
                      {o.items.map((i, idx) => (
                        <div className="summary-item" key={idx}>
                          <div>{i.name}<small>{i.author} · {money(i.price)} × {i.quantity}</small></div>
                          <strong>{money(i.lineTotal)}</strong>
                        </div>
                      ))}
                      <div className="summary-line mt-2"><span>Subtotal</span><span>{money(o.subtotal)}</span></div>
                      <div className="summary-line"><span>Delivery</span><span>{o.deliveryCharge ? money(o.deliveryCharge) : "Free"}</span></div>
                      <div className="summary-line total"><span>Total</span><span>{money(o.total)}</span></div>
                      <div className="mt-3" style={{ fontSize: 14, color: "#625f70" }}>
                        <strong style={{ color: "#17152b" }}>Delivering to:</strong> {o.delivery.fullName}, {o.delivery.address}, {o.delivery.city} · {o.delivery.phone}
                        <br /><strong style={{ color: "#17152b" }}>Payment reference:</strong> {o.paymentReference} ({paymentLabel(o)})
                      </div>
                    </div>
                  )}

                  <div className="order-actions" style={{ paddingTop: 14 }}>
                    {awaitingPay && <Link to={`/payment?order=${encodeURIComponent(o.orderId)}`} className="shop-btn primary sm"><i className="bi bi-qr-code"></i> Pay now</Link>}
                    {o.orderStatus !== "Cancelled" && <Link to={`/order-tracking?order=${encodeURIComponent(o.orderId)}`} className="shop-btn outline sm"><i className="bi bi-truck"></i> Track</Link>}
                    {o.paymentStatus === "Paid" && <Link to={`/receipt?order=${encodeURIComponent(o.orderId)}`} className="shop-btn outline sm"><i className="bi bi-receipt"></i> Receipt</Link>}
                    {o.orderStatus === "Processing" && o.paymentStatus === "Pending" && (
                      <button className="shop-btn danger sm" disabled={busyId === o.orderId} onClick={() => cancel(o)}><i className="bi bi-x-circle"></i> Cancel order</button>
                    )}
                    <Link to="/grievances" className="shop-btn outline sm"><i className="bi bi-chat-left-text"></i> Report a problem</Link>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>
      <Footer variant="simple" />
    </div>
  );
}
