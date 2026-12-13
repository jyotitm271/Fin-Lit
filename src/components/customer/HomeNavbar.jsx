import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";

// The Home page uses a different navbar (fixed-top, centred links, icon cart)
// from the inner pages, so it has its own component.
export default function HomeNavbar() {
  const [open, setOpen] = useState(false);
  const { user, isLoggedIn, isCustomer, logout } = useAuth();
  const { cartCount } = useCart();
  const navigate = useNavigate();
  const close = () => setOpen(false);

  return (
    <nav className="navbar navbar-expand-lg fixed-top" aria-label="Main navigation">
      <div className="container">
        <Link className="navbar-brand" to="/">
          <img src="/images/book logo.jpg" alt="FinLit logo" className="logo-img" />
          <span>FinLit</span>
        </Link>
        <button
          className="navbar-toggler"
          type="button"
          aria-expanded={open}
          aria-label="Toggle menu"
          onClick={() => setOpen(!open)}
        >
          <span className="navbar-toggler-icon"></span>
        </button>
        <div className={"collapse navbar-collapse" + (open ? " show" : "")} id="mainNavbar">
          <ul className="navbar-nav mx-auto" onClick={close}>
            <li className="nav-item"><Link className="nav-link active" aria-current="page" to="/">Home</Link></li>
            <li className="nav-item"><Link className="nav-link" to="/learn">Learn</Link></li>
            <li className="nav-item"><Link className="nav-link" to="/books">Books</Link></li>
            <li className="nav-item"><a className="nav-link" href="#services">Services</a></li>
            <li className="nav-item"><a className="nav-link" href="#about">About</a></li>
            {isCustomer && (
              <li className="nav-item"><Link className="nav-link" to="/orders">My Orders</Link></li>
            )}
          </ul>
          <div className="nav-actions" onClick={close}>
            <Link to="/cart" className="cart-btn" aria-label="Shopping cart">
              <i className="bi bi-cart3"></i>
              <span className="cart-count">{cartCount}</span>
            </Link>
            {!isLoggedIn && (
              <>
                <Link to="/login" className="login-btn">Login</Link>
                <Link to="/register" className="register-btn">Register</Link>
              </>
            )}
            {isLoggedIn && (
              <>
                <span className="user-name">
                  <i className="bi bi-person-circle me-1"></i>
                  {user.name}
                </span>
                <button type="button" className="logout-btn" onClick={() => { logout(); navigate("/"); }}>
                  <i className="bi bi-box-arrow-right me-1"></i>Logout
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
