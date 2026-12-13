import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import Footer from "../../components/customer/Footer";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";
import { booksApi } from "../../api";
import PageLoader from "../../components/common/PageLoader";
import { KEYS, writeString } from "../../utils/storage";
import "../../styles/book-details.css";

export default function BookDetails() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { isLoggedIn } = useAuth();
  const { addToCart, buyNow } = useCart();

  const [book, setBook] = useState(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    booksApi
      .get(id)
      .then((res) => !cancelled && setBook(res.book))
      .catch(() => !cancelled && setBook(null))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [id]);
  const [quantity, setQuantity] = useState(1);

  const backLink = (
    <Link to="/books" className="back-link">
      <i className="bi bi-arrow-left"></i> Back to Books
    </Link>
  );

  if (loading) {
    return (
      <div className="page-book-details">
        <Navbar />
        <section className="details-section"><div className="container"><PageLoader text="Loading book..." /></div></section>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="page-book-details">
        <Navbar />
        <section className="details-section">
          <div className="container">
            {backLink}
            <div className="not-found" style={{ display: "block" }}>
              <i className="bi bi-book"></i>
              <h2>Book Not Found</h2>
              <p>The book you are looking for could not be found.</p>
              <Link to="/books" className="btn btn-primary">Browse Books</Link>
            </div>
          </div>
        </section>
        <Footer variant="simple" />
      </div>
    );
  }

  const stock = Number(book.stock) || 0;
  const maxQuantity = Math.min(Math.max(stock, 1), 10);

  let stockClass = "stock-available", stockIcon = "bi-check-circle", stockText = stock + " available";
  if (stock <= 0) {
    stockClass = "stock-soldout"; stockIcon = "bi-x-circle"; stockText = "Sold Out";
  } else if (stock <= 5) {
    stockClass = "stock-low"; stockIcon = "bi-exclamation-circle"; stockText = stock + " left";
  }

  const disabled = stock <= 0 || !isLoggedIn;
  const label = (soldOut, loginText, normal) => (stock <= 0 ? soldOut : !isLoggedIn ? loginText : normal);

  function increase() {
    if (quantity < maxQuantity) setQuantity(quantity + 1);
    else alert(`You can purchase a maximum of ${maxQuantity} copy/copies.`);
  }
  function decrease() {
    if (quantity > 1) setQuantity(quantity - 1);
  }
  function onQuantityInput(e) {
    const n = Number(e.target.value) || 1;
    setQuantity(Math.min(Math.max(n, 1), maxQuantity));
  }

  function requireLogin() {
    if (isLoggedIn) return true;
    writeString(KEYS.redirect, "/books/" + encodeURIComponent(book.id));
    alert("Please login to purchase this book.");
    navigate("/login");
    return false;
  }

  async function handleAddToCart() {
    if (!requireLogin()) return;
    const error = await addToCart(book, quantity);
    alert(error || `"${book.name}" has been added to your cart.`);
  }

  async function handleBuyNow() {
    if (!requireLogin()) return;
    if (stock <= 0) return alert("This book is sold out.");
    if (quantity > stock) return alert(`Only ${stock} copy/copies are available.`);
    const error = await buyNow(book, quantity);
    if (error) return alert(error);
    navigate("/checkout");
  }

  return (
    <div className="page-book-details">
      <Navbar />

      <section className="details-section">
        <div className="container">
          {backLink}

          <div className="details-card">
            <div className="row g-5 align-items-center">
              <div className="col-lg-5">
                <div className="book-image-box">
                  {book.image ? (
                    <img src={book.image} alt={book.name} />
                  ) : (
                    <div className="image-placeholder">
                      <i className="bi bi-book"></i>
                      <p>No Image Available</p>
                    </div>
                  )}
                </div>
              </div>

              <div className="col-lg-7">
                <span className="book-label">{book.genre || "Other"}</span>
                <h1 className="book-title">{book.name}</h1>

                <div className="author">
                  <i className="bi bi-person me-1"></i>
                  Written by <strong>{book.author || "Unknown Author"}</strong>
                </div>

                <div className="price">Rs. {Number(book.price || 0).toLocaleString()}</div>

                <div className={"stock-status " + stockClass}>
                  <i className={"bi " + stockIcon}></i> {stockText}
                </div>

                <p className="description">
                  {book.description || "No description available for this book."}
                </p>

                <div className="book-info-grid">
                  <div className="info-item"><small>Pages</small><strong>{book.pages || "Not specified"}</strong></div>
                  <div className="info-item"><small>Language</small><strong>{book.language || "English"}</strong></div>
                  <div className="info-item"><small>Publication Year</small><strong>{book.publicationYear || "Not specified"}</strong></div>
                  <div className="info-item"><small>Genre</small><strong>{book.genre || "Other"}</strong></div>
                </div>

                <div className="quantity-label">Quantity</div>
                <div className="quantity-box">
                  <button type="button" onClick={decrease}>−</button>
                  <input
                    type="number"
                    value={quantity}
                    min="1"
                    max={maxQuantity}
                    disabled={stock <= 0}
                    onChange={onQuantityInput}
                  />
                  <button type="button" onClick={increase}>+</button>
                </div>

                <div className="action-buttons">
                  <button className="add-cart-btn" onClick={handleAddToCart} disabled={disabled}>
                    <i className="bi bi-cart-plus me-2"></i>
                    {label("Sold Out", "Login to Add", "Add to Cart")}
                  </button>
                  <button className="buy-now-btn" onClick={handleBuyNow} disabled={disabled}>
                    <i className="bi bi-lightning-charge me-2"></i>
                    {label("Sold Out", "Login to Buy", "Buy Now")}
                  </button>
                </div>

                {!isLoggedIn && stock > 0 && (
                  <p className="mt-3 mb-0" style={{ color: "#625f70", fontSize: 13 }}>
                    <i className="bi bi-info-circle me-1"></i>
                    Please{" "}
                    <Link to="/login" style={{ color: "#6d3df5", fontWeight: 600 }}>login</Link>{" "}
                    to purchase this book.
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      <Footer variant="simple" />
    </div>
  );
}
