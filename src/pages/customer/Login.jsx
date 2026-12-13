import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import { useAuth } from "../../context/AuthContext";
import { apiError } from "../../api/client";
import { KEYS, readString, remove } from "../../utils/storage";
import "../../styles/login.css";

export default function Login() {
  const { isLoggedIn, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null); // { type: "success" | "error", text }

  if (isLoggedIn && !message) return <Navigate to="/" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    if (email.trim() === "" || password === "") {
      setMessage({ type: "error", text: "Please enter your email and password." });
      return;
    }
    setSubmitting(true);
    try {
      // Real login: the server checks the password hash and returns a signed token.
      await login(email.trim(), password, remember);
    } catch (error) {
      setMessage({ type: "error", text: apiError(error, "Login failed. Please try again.") });
      setSubmitting(false);
      return;
    }
    setMessage({ type: "success", text: "Login successful! Redirecting..." });

    const redirect = readString(KEYS.redirect);
    setTimeout(() => {
      if (redirect) remove(KEYS.redirect);
      navigate(redirect || "/", { replace: true });
    }, 800);
  }

  return (
    <div className="page-login">
      <Navbar />
      <section className="login-section">
        <div className="container">
          <div className="row login-wrapper g-0">
            <div className="col-lg-5">
              <div className="login-info">
                <img src="/images/book logo.jpg" alt="FinLit" className="login-logo" />
                <h1>Welcome Back!</h1>
                <p>
                  Sign in to your FinLit account to purchase books, manage your cart,
                  make payments and track your orders.
                </p>
                {[
                  ["bi-cart-check", "Add and purchase financial literacy books"],
                  ["bi-qr-code", "Make secure QR payments"],
                  ["bi-receipt", "Access your digital receipts"],
                  ["bi-truck", "Track your book deliveries"],
                  ["bi-headset", "Submit and manage grievances"],
                ].map(([icon, text]) => (
                  <div className="login-benefit" key={icon}>
                    <i className={"bi " + icon}></i>
                    <span>{text}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="col-lg-7">
              <div className="login-form-area">
                <h2>Sign In</h2>
                <p className="login-subtitle">Enter your account details to continue.</p>

                {message && (
                  <div
                    id="loginMessage"
                    className={message.type === "error" ? "error-message" : "success-message"}
                    style={{ display: "block" }}
                  >
                    {message.text}
                  </div>
                )}

                <form onSubmit={handleSubmit}>
                  <div className="mb-3">
                    <label className="form-label">Email Address</label>
                    <input
                      type="email"
                      className="form-control"
                      placeholder="Enter your email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label">Password</label>
                    <div className="password-wrapper">
                      <input
                        type={showPassword ? "text" : "password"}
                        className="form-control"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                        <i className={"bi " + (showPassword ? "bi-eye-slash" : "bi-eye")}></i>
                      </button>
                    </div>
                  </div>

                  <div className="login-options">
                    <label className="remember-me">
                      <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Remember me
                    </label>
                    <a
                      href="#"
                      className="forgot-password"
                      onClick={(e) => {
                        e.preventDefault();
                        alert("Password recovery will be connected to the backend later.");
                      }}
                    >
                      Forgot Password?
                    </a>
                  </div>

                  <button type="submit" className="login-btn" disabled={submitting}>
                    <i className="bi bi-box-arrow-in-right"></i> {submitting ? "Signing in..." : "Login"}
                  </button>
                </form>

                <div className="register-text">
                  Don't have an account? <Link to="/register">Create an account</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
