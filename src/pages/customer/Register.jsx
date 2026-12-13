import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import Navbar from "../../components/customer/Navbar";
import { useAuth } from "../../context/AuthContext";
import { apiError } from "../../api/client";
import { KEYS, readString, remove } from "../../utils/storage";
import { EMAIL_PATTERN, PHONE_PATTERN } from "../../utils/format";
import "../../styles/login.css";

// Same layout as the Login page (login.css), with the extra fields for a new account.
export default function Register() {
  const { isLoggedIn, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState(null);

  if (isLoggedIn && !message) return <Navigate to="/" replace />;

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }));
  const fail = (text) => setMessage({ type: "error", text });

  async function handleSubmit(e) {
    e.preventDefault();
    const name = form.name.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    if (name.length < 2) return fail("Please enter your full name.");
    if (!EMAIL_PATTERN.test(email)) return fail("Please enter a valid email address.");
    if (!PHONE_PATTERN.test(phone)) return fail("Please enter a valid phone number.");
    if (form.password.length < 8 || !/[A-Za-z]/.test(form.password) || !/[0-9]/.test(form.password)) {
      return fail("Password must be at least 8 characters and include a letter and a number.");
    }
    if (form.password !== form.confirm) return fail("Passwords do not match.");

    setSubmitting(true);
    try {
      await register({ name, email, phone, password: form.password });
    } catch (error) {
      fail(apiError(error, "Registration failed. Please try again."));
      setSubmitting(false);
      return;
    }
    setMessage({ type: "success", text: "Account created! Redirecting..." });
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
                <h1>Join FinLit</h1>
                <p>Create your free account to buy financial literacy books, pay by QR, and follow your orders from checkout to delivery.</p>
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
                <h2>Create Account</h2>
                <p className="login-subtitle">Fill in your details to get started.</p>

                {message && (
                  <div className={message.type === "error" ? "error-message" : "success-message"} style={{ display: "block" }}>
                    {message.text}
                  </div>
                )}

                <form onSubmit={handleSubmit} noValidate>
                  <div className="mb-3">
                    <label className="form-label" htmlFor="reg-name">Full Name</label>
                    <input id="reg-name" type="text" className="form-control" placeholder="Enter your full name" value={form.name} onChange={set("name")} autoComplete="name" />
                  </div>
                  <div className="row">
                    <div className="col-md-6 mb-3">
                      <label className="form-label" htmlFor="reg-email">Email Address</label>
                      <input id="reg-email" type="email" className="form-control" placeholder="Enter your email" value={form.email} onChange={set("email")} autoComplete="email" />
                    </div>
                    <div className="col-md-6 mb-3">
                      <label className="form-label" htmlFor="reg-phone">Phone Number</label>
                      <input id="reg-phone" type="tel" className="form-control" placeholder="e.g. 9812345678" value={form.phone} onChange={set("phone")} autoComplete="tel" />
                    </div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label" htmlFor="reg-password">Password</label>
                    <div className="password-wrapper">
                      <input id="reg-password" type={showPassword ? "text" : "password"} className="form-control" placeholder="At least 8 characters, with a letter and a number" value={form.password} onChange={set("password")} autoComplete="new-password" />
                      <button type="button" className="password-toggle" onClick={() => setShowPassword(!showPassword)}>
                        <i className={"bi " + (showPassword ? "bi-eye-slash" : "bi-eye")}></i>
                      </button>
                    </div>
                  </div>
                  <div className="mb-4">
                    <label className="form-label" htmlFor="reg-confirm">Confirm Password</label>
                    <input id="reg-confirm" type={showPassword ? "text" : "password"} className="form-control" placeholder="Re-enter your password" value={form.confirm} onChange={set("confirm")} autoComplete="new-password" />
                  </div>

                  <button type="submit" className="login-btn" disabled={submitting}>
                    <i className="bi bi-person-plus"></i> {submitting ? "Creating account..." : "Create Account"}
                  </button>
                </form>

                <div className="register-text">
                  Already have an account? <Link to="/login">Sign in</Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
