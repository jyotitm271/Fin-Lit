import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import PageLoader from "../../components/common/PageLoader";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { ordersApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { PHONE_PATTERN } from "../../utils/format";
import "../../styles/shop.css";

export default function Checkout() {
  const { user } = useAuth();
  const { cart, refresh } = useCart();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [form, setForm] = useState({ fullName: user?.name || "", phone: user?.phone || "", address: "", city: "", notes: "" });
  const [error, setError] = useState("");
  const [issues, setIssues] = useState([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    refresh().then(() => !cancelled && setReady(true));
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));

  async function placeOrder(e) {
    e.preventDefault();
    setError("");
    setIssues([]);
    if (form.fullName.trim().length < 2) return setError("Please enter the receiver's full name.");
    if (!PHONE_PATTERN.test(form.phone.trim())) return setError("Please enter a valid phone number.");
    if (form.address.trim().length < 5) return setError("Please enter the delivery address.");
    if (form.city.trim().length < 2) return setError("Please enter the city.");

    setBusy(true);
    try {
      // The server recalculates every price from the database and creates the order in one transaction.
      const { order } = await ordersApi.create({
        fullName: form.fullName.trim(), phone: form.phone.trim(), address: form.address.trim(),
        city: form.city.trim(), notes: form.notes.trim(),
      });
      await refresh(); // the cart is now empty
      navigate(`/payment?order=${encodeURIComponent(order.orderId)}`, { replace: true });
    } catch (err) {
      setError(apiError(err));
      setIssues(err.response?.data?.issues || []);
      refresh();
      setBusy(false);
    }
  }

  if (!ready) return (<div className="page-shop"><Navbar /><PageLoader text="Preparing checkout..." /></div>);

  return (
    <div className="page-shop">
      <Navbar />
      <section className="shop-section">
        <div className="container">
          <h1 className="shop-title">Checkout</h1>
          <p className="shop-sub">Enter your delivery details. You will pay by QR on the next step.</p>

          {!cart.items.length ? (
            <div className="shop-card shop-empty">
              <i className="bi bi-cart-x"></i>
              <h3>Your cart is empty</h3>
              <p>Add a book before checking out.</p>
              <Link to="/books" className="shop-btn primary">Browse Books</Link>
            </div>
          ) : (
            <form onSubmit={placeOrder} noValidate>
              <div className="row g-4">
                <div className="col-lg-7">
                  <div className="shop-card">
                    <h2>Delivery information</h2>
                    {error && (
                      <div className="shop-alert error" role="alert">
                        {error}
                        {issues.length > 0 && <ul>{issues.map((i) => <li key={i.bookId}>{i.message}</li>)}</ul>}
                        {issues.length > 0 && <div className="mt-2"><Link to="/cart">Review your cart</Link></div>}
                      </div>
                    )}
                    <div className="row">
                      <div className="col-md-6 shop-field"><label htmlFor="co-name">Receiver's full name</label><input id="co-name" className="shop-input" value={form.fullName} onChange={set("fullName")} autoComplete="name" /></div>
                      <div className="col-md-6 shop-field"><label htmlFor="co-phone">Phone number</label><input id="co-phone" className="shop-input" type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" /></div>
                    </div>
                    <div className="shop-field"><label htmlFor="co-email">Email</label><input id="co-email" className="shop-input" value={user?.email || ""} readOnly /></div>
                    <div className="shop-field"><label htmlFor="co-address">Delivery address</label><input id="co-address" className="shop-input" placeholder="Street, tole / area, house number" value={form.address} onChange={set("address")} autoComplete="street-address" /></div>
                    <div className="shop-field"><label htmlFor="co-city">City</label><input id="co-city" className="shop-input" value={form.city} onChange={set("city")} autoComplete="address-level2" /></div>
                    <div className="shop-field"><label htmlFor="co-notes">Delivery notes (optional)</label><textarea id="co-notes" className="shop-input" maxLength={500} placeholder="Landmark, preferred time, etc." value={form.notes} onChange={set("notes")} /></div>
                    <div className="shop-alert info mb-0"><i className="bi bi-qr-code me-1"></i> Payment method: <strong>QR Payment</strong>. Your order is confirmed for delivery after the store verifies your payment.</div>
                  </div>
                </div>

                <div className="col-lg-5">
                  <div className="shop-card shop-sticky">
                    <h2>Order summary</h2>
                    {cart.items.map((i) => (
                      <div className="summary-item" key={i.id}>
                        <div>{i.name}<small>{money(i.price)} × {i.quantity}</small></div>
                        <strong>{money(i.price * i.quantity)}</strong>
                      </div>
                    ))}
                    <div className="summary-line mt-2"><span>Subtotal</span><span>{money(cart.subtotal)}</span></div>
                    <div className="summary-line"><span>Delivery</span><span>{cart.deliveryCharge ? money(cart.deliveryCharge) : "Free"}</span></div>
                    <div className="summary-line total"><span>Total</span><span>{money(cart.total)}</span></div>
                    <button type="submit" className="shop-btn primary block mt-3" disabled={busy}>
                      <i className="bi bi-lock"></i> {busy ? "Placing order..." : "Place order & pay"}
                    </button>
                    <Link to="/cart" className="shop-btn outline block mt-2">Back to cart</Link>
                  </div>
                </div>
              </div>
            </form>
          )}
        </div>
      </section>
      <Footer variant="simple" />
    </div>
  );
}
