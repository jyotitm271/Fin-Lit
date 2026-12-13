import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useCart } from "../../context/CartContext";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const { user, isLoggedIn, isCustomer, logout } = useAuth();
  const { cartCount } = useCart();
  const navigate = useNavigate();
  const link = ({ isActive }) => "nav-link" + (isActive ? " active" : "");
  const close = () => setOpen(false);

  return (
    <nav className="navbar navbar-expand-lg bg-white sticky-top shadow-sm">
      <div className="container">
        <Link className="navbar-brand d-flex align-items-center" to="/">
          <img src="/images/book logo.jpg" alt="FinLit Logo" className="logo-img" />
          <span>FinLit</span>
        </Link>

        <button className="navbar-toggler" type="button" onClick={() => setOpen(!open)}>
          <span className="navbar-toggler-icon"></span>
        </button>

        <div className={"collapse navbar-collapse" + (open ? " show" : "")}>
          <ul className="navbar-nav ms-auto align-items-lg-center" onClick={close}>
            <li className="nav-item"><NavLink end className={link} to="/">Home</NavLink></li>
            <li className="nav-item"><NavLink className={link} to="/learn">Learn</NavLink></li>
            <li className="nav-item"><NavLink className={link} to="/books">Books</NavLink></li>
            <li className="nav-item"><a className="nav-link" href="/#services">Services</a></li>
            <li className="nav-item"><a className="nav-link" href="/#about">About</a></li>

            <li className="nav-item">
              <NavLink className={link} to="/cart">
                <i className="bi bi-cart3"></i> Cart{" "}
                <span className="badge bg-primary">{cartCount}</span>
              </NavLink>
            </li>

            {!isLoggedIn && (
              <>
                <li className="nav-item"><NavLink className={link} to="/login">Login</NavLink></li>
                <li className="nav-item"><NavLink className={link} to="/register">Register</NavLink></li>
              </>
            )}

            {isCustomer && (
              <li className="nav-item"><NavLink className={link} to="/orders">My Orders</NavLink></li>
            )}

            {isLoggedIn && (
              <>
                <li className="nav-item">
                  <span className="nav-link user-name">
                    <i className="bi bi-person-circle me-1"></i>
                    {user.name}
                  </span>
                </li>
                <li className="nav-item">
                  <button
                    className="logout-btn"
                    onClick={() => { logout(); navigate("/"); }}
                  >
                    <i className="bi bi-box-arrow-right me-1"></i> Logout
                  </button>
                </li>
              </>
            )}
          </ul>
        </div>
      </div>
    </nav>
  );
}
