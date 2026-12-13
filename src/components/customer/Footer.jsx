import { Link } from "react-router-dom";

// variant="simple"  -> just the copyright line (book details)
// variant="books"   -> 3-column footer used on the Books page
// default           -> footer used on Learn / other pages
export default function Footer({ variant = "default" }) {
  if (variant === "simple") {
    return (
      <footer className="footer">
        <div className="container text-center">
          <p className="mb-0">© 2026 FinLit. All Rights Reserved.</p>
        </div>
      </footer>
    );
  }

  if (variant === "books") {
    return (
      <footer className="footer">
        <div className="container">
          <div className="row">
            <div className="col-md-4 mb-4">
              <h5>FinLit</h5>
              <p>Your online financial literacy bookstore for learning, reading and growing financially.</p>
            </div>
            <div className="col-md-4 mb-4">
              <h5>Quick Links</h5>
              <Link to="/">Home</Link>
              <Link to="/learn">Learn</Link>
              <Link to="/books">Books</Link>
            </div>
            <div className="col-md-4 mb-4">
              <h5>Services</h5>
              <Link to="/payment">QR Payment</Link>
              <Link to="/receipt">Receipt</Link>
              <Link to="/order-tracking">Delivery</Link>
              <Link to="/grievances">Grievance</Link>
            </div>
          </div>
          <hr />
          <div className="text-center"><p className="mb-0">© 2026 FinLit. All Rights Reserved.</p></div>
        </div>
      </footer>
    );
  }

  return (
    <footer className="footer">
      <div className="container">
        <div className="row">
          <div className="col-md-6">
            <h5><i className="bi bi-book-half"></i> FinLit</h5>
            <p>Making financial knowledge simple, accessible and useful for everyone.</p>
          </div>
          <div className="col-md-3">
            <h6>Quick Links</h6>
            <Link to="/">Home</Link><br />
            <Link to="/learn">Learn</Link><br />
            <Link to="/books">Books</Link>
          </div>
          <div className="col-md-3">
            <h6>Services</h6>
            <Link to="/payment">QR Payment</Link><br />
            <Link to="/order-tracking">Delivery</Link><br />
            <Link to="/grievances">Grievance</Link>
          </div>
        </div>
        <hr />
        <div className="text-center"><small>© 2026 FinLit. All Rights Reserved.</small></div>
      </div>
    </footer>
  );
}
