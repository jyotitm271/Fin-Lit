import { Link } from "react-router-dom";

export default function HomeFooter() {
  return (
    <footer>
      <div className="container">
        <div className="row g-4">
          <div className="col-lg-4">
            <Link className="footer-brand" to="/">
              <span className="brand-icon"><i className="bi bi-book-half"></i></span>
              Fin<span>Lit</span>
            </Link>
            <p>An online platform for financial literacy, educational resources and books.</p>
          </div>
          <div className="col-6 col-lg-2">
            <h4>Platform</h4>
            <Link to="/">Home</Link>
            <Link to="/learn">Learn</Link>
            <Link to="/books">Books</Link>
            <a href="#about">About</a>
          </div>
          <div className="col-6 col-lg-3">
            <h4>Services</h4>
            <a href="#services">QR Payment</a>
            <a href="#services">Receipts</a>
            <a href="#services">Delivery</a>
            <Link to="/grievances">Grievances</Link>
          </div>
          <div className="col-lg-3">
            <h4>Connect</h4>
            <p>Questions about financial literacy or our services?</p>
            <div className="social-icons">
              <a href="#" aria-label="Facebook"><i className="bi bi-facebook"></i></a>
              <a href="#" aria-label="Instagram"><i className="bi bi-instagram"></i></a>
              <a href="#" aria-label="Email"><i className="bi bi-envelope"></i></a>
            </div>
          </div>
        </div>
        <div className="footer-bottom">
          <p>© 2026 FinLit. All rights reserved.</p>
          <p>Financial Literacy Bookstore</p>
        </div>
      </div>
    </footer>
  );
}
