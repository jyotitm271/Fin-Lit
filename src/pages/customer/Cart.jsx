import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import PageLoader from "../../components/common/PageLoader";
import { useCart } from "../../context/CartContext";
import { cartApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import "../../styles/cart.css";

// The cart is stored in PostgreSQL. The server removes sold-out books and lowers quantities that
// exceed stock (cart.adjusted), prices every line from the database, and works out
// subtotal / delivery / total, so the numbers here always match what checkout will charge.
export default function Cart() {
  const { cart, refresh, updateQuantity, removeItem } = useCart();
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [warning, setWarning] = useState(false);
  const [busy, setBusy] = useState(false);

  // Run once when the page opens: fetch the latest cart (and stock) from the server.
  useEffect(() => {
    let cancelled = false;
    refresh().then((fresh) => {
      if (cancelled) return;
      if (fresh?.adjusted) setWarning(true);
      setReady(true);
    });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const maxFor = (item) => Math.min(Math.max(item.stock, 1), 10);

  async function setQuantity(item, value) {
    let quantity = Number(value) || 1;
    if (quantity < 1) quantity = 1;
    if (quantity > maxFor(item)) {
      alert(`Only ${item.stock} copy/copies are currently available.`);
      quantity = maxFor(item);
    }
    if (quantity === item.quantity) return;
    const { error, notice } = await updateQuantity(item.id, quantity);
    if (error) alert(error);
    else if (notice) alert(notice);
  }

  async function handleRemove(item) {
    if (!confirm(`Remove "${item.name}" from your cart?`)) return;
    const error = await removeItem(item.id);
    if (error) alert(error);
  }

  const { subtotal, deliveryCharge: delivery, total } = cart;

  async function goToCheckout() {
    if (!cart.items.length) return alert("Your cart is empty.");
    setBusy(true);
    try {
      await cartApi.validate(); // stock is re-checked on the server before checkout
      navigate("/checkout");
    } catch (error) {
      const issues = error.response?.data?.issues;
      alert(issues?.length ? issues.map((i) => i.message).join("\n") : apiError(error));
      refresh();
    } finally {
      setBusy(false);
    }
  }

  if (!ready) {
    return (
      <div className="page-cart">
        <Navbar />
        <PageLoader text="Loading your cart..." />
      </div>
    );
  }

  return (
    <div className="page-cart">
      <Navbar />

      <section className="cart-section">
        <div className="container">
          <h1 className="page-title">Shopping Cart</h1>
          <p className="page-subtitle">Review your selected books before checkout.</p>

          {warning && (
            <div>
              <div className="warning-box">
                <i className="bi bi-info-circle me-1"></i>
                Your cart was updated because some book quantities changed based on current stock availability.
              </div>
            </div>
          )}

          <div className="row g-4">
            <div className="col-lg-8">
              <div className="cart-card">
                {!cart.items.length ? (
                  <div className="empty-cart">
                    <i className="bi bi-cart-x"></i>
                    <h3>Your cart is empty</h3>
                    <p>Add some financial literacy books to get started.</p>
                    <Link to="/books" className="browse-btn">Browse Books</Link>
                  </div>
                ) : (
                  cart.items.map((item) => {
                    const stock = item.stock;
                    const quantity = Number(item.quantity) || 1;
                    const itemPrice = Number(item.price) || 0;

                    let stockClass = "stock-ok", stockText = stock + " available";
                    if (stock <= 5) { stockClass = "stock-low"; stockText = stock + " left"; }
                    if (stock <= 0) { stockClass = "stock-out"; stockText = "Sold Out"; }

                    return (
                      <div className="cart-item" key={item.id}>
                        <div className="book-image">
                          {item.image ? (
                            <img src={item.image} alt={item.name} />
                          ) : (
                            <i className="bi bi-book book-placeholder"></i>
                          )}
                        </div>

                        <div className="item-info">
                          <h5>{item.name}</h5>
                          <div className="item-author">{item.author ? "By " + item.author : ""}</div>
                          <div className="item-price">{money(itemPrice)}</div>
                          <div className={"stock-text " + stockClass}>
                            <i className="bi bi-box-seam me-1"></i> {stockText}
                          </div>
                        </div>

                        <div className="quantity-box">
                          <button type="button" onClick={() => setQuantity(item, quantity - 1)}>−</button>
                          <input
                            type="number"
                            value={quantity}
                            min="1"
                            max={maxFor(item)}
                            onChange={(e) => setQuantity(item, e.target.value)}
                          />
                          <button type="button" onClick={() => setQuantity(item, quantity + 1)}>+</button>
                        </div>

                        <div className="item-total">{money(itemPrice * quantity)}</div>

                        <button type="button" className="remove-btn" title="Remove" onClick={() => handleRemove(item)}>
                          <i className="bi bi-trash3"></i>
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div className="col-lg-4">
              <div className="summary-card">
                <h3 className="summary-title">Order Summary</h3>
                <div className="summary-row"><span>Subtotal</span><strong>{money(subtotal)}</strong></div>
                <div className="summary-row"><span>Delivery</span><strong>{money(delivery)}</strong></div>
                <div className="summary-row total"><span>Total</span><strong>{money(total)}</strong></div>

                <button className="checkout-btn" onClick={goToCheckout} disabled={subtotal <= 0 || busy}>
                  <i className="bi bi-credit-card me-2"></i> Proceed to Checkout
                </button>
                <Link to="/books" className="continue-btn">
                  <i className="bi bi-arrow-left me-1"></i> Continue Shopping
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer variant="simple" />
    </div>
  );
}
