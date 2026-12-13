import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { booksApi } from "../../api";
import HomeNavbar from "../../components/customer/HomeNavbar";
import HomeFooter from "../../components/customer/HomeFooter";

const TOPICS = ["Saving", "Investment", "Insurance", "Banking"];

const STATS = [
  { target: 500, label: "Books" },
  { target: 20, label: "Topics" },
  { target: 1000, label: "Readers" },
];

const CATEGORIES = [
  { icon: "bi-wallet2", title: "Personal finance", text: "Manage your money with confidence." },
  { icon: "bi-piggy-bank", title: "Saving", text: "Build habits and financial security." },
  { icon: "bi-graph-up-arrow", title: "Investment", text: "Understand basic concepts and strategies." },
  { icon: "bi-bank", title: "Banking", text: "Know your accounts and financial products." },
];

// Showcase cards on Home. The look (colour, icon, tag) is fixed here; the name, author and
// price are replaced with the live values from the database once they load.
const FEATURED = [
  { color: "book-purple", tag: "Popular", icon: "bi-wallet2", title: ["Personal", "Finance"], name: "Personal Finance for Beginners", author: "Financial Learning Press", price: 500, id: "BOOK001" },
  { color: "book-blue", tag: "New", icon: "bi-graph-up-arrow", title: ["Smart", "Investment"], name: "Introduction to Investment", author: "Finance Academy", price: 650, id: "BOOK002" },
  { color: "book-green", icon: "bi-piggy-bank", title: ["The Art of", "Saving"], name: "The Art of Saving Money", author: "Money Matters", price: 450, id: "BOOK003" },
  { color: "book-orange", icon: "bi-shield-check", title: ["Understanding", "Insurance"], name: "Understanding Insurance", author: "Financial Knowledge Hub", price: 700, id: "BOOK004" },
];

const SERVICES = [
  { icon: "bi-qr-code-scan", title: "QR payment", text: "Pay quickly with QR-based payment services." },
  { icon: "bi-receipt", title: "Receipt management", text: "View and keep your payment receipts online." },
  { icon: "bi-truck", title: "Delivery information", text: "Track your order and see delivery details." },
  { icon: "bi-chat-left-text", title: "Grievances", text: "Report a problem and follow its progress.", link: true },
];

function useCountUp(target, duration = 1500) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    let frame;
    const start = performance.now();
    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      setValue(Math.round(target * progress));
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}

function Stat({ target, label }) {
  const value = useCountUp(target);
  return (
    <div className="stat-item">
      <div className="stat-number">{value}+</div>
      <div className="stat-label">{label}</div>
    </div>
  );
}

export default function Home() {
  const [search, setSearch] = useState("");
  const [liveBooks, setLiveBooks] = useState(null); // null until the API answers
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    booksApi
      .list()
      .then((res) => !cancelled && setLiveBooks(res.books))
      .catch(() => {}); // if the API is down the static showcase is still shown
    return () => { cancelled = true; };
  }, []);

  // Merge live data into each showcase card; hide cards whose book was deleted.
  const featured = FEATURED.flatMap((card) => {
    if (!liveBooks) return [card];
    const book = liveBooks.find((b) => b.id === card.id);
    return book ? [{ ...card, name: book.name, author: book.author, price: book.price }] : [];
  });

  // Smooth-scroll to #services / #about when arriving via /#services
  useEffect(() => {
    if (window.location.hash) {
      document.querySelector(window.location.hash)?.scrollIntoView({ behavior: "smooth" });
    }
  }, []);

  function handleSearch(e) {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? "/books?search=" + encodeURIComponent(q) : "/books");
  }

  return (
    <>
      <a href="#main" className="skip-link">Skip to content</a>
      <HomeNavbar />

      <main id="main">
        {/* HERO */}
        <section className="hero-section">
          <div className="container">
            <div className="row align-items-center g-5">
              <div className="col-lg-7">
                <p className="hero-tagline">Learn today. Secure tomorrow.</p>
                <h1>
                  Build your<br />
                  financial future<br />
                  through knowledge
                </h1>
                <p className="hero-description">
                  Find books on saving, investing, banking and insurance,
                  and order them online with QR payment.
                </p>

                <form className="search-form" role="search" onSubmit={handleSearch}>
                  <div className="search-input">
                    <i className="bi bi-search"></i>
                    <label htmlFor="searchInput" className="visually-hidden">Search books</label>
                    <input
                      type="text"
                      id="searchInput"
                      placeholder="Search by title, author or topic"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                    />
                  </div>
                  <button type="submit">Search books</button>
                </form>

                <div className="quick-topics">
                  <span>Popular:</span>
                  {TOPICS.map((t) => (
                    <Link key={t} to={"/books?search=" + encodeURIComponent(t)}>{t}</Link>
                  ))}
                </div>

                <div className="hero-stats">
                  {STATS.map((s) => <Stat key={s.label} {...s} />)}
                </div>
              </div>

              <div className="col-lg-5">
                <div className="hero-visual" aria-hidden="true">
                  <div className="library-bg"></div>
                  <div className="library-frame">
                    <svg className="shelf-svg" viewBox="0 0 300 380" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg"><rect x="30" y="40" width="26" height="80" rx="3" fill="#6d3df5"/><rect x="58" y="56" width="20" height="64" rx="3" fill="#3479e9"/><rect x="80" y="30" width="28" height="90" rx="3" fill="#28ad78"/><rect x="110" y="50" width="22" height="70" rx="3" fill="#ef9650"/><rect x="134" y="36" width="26" height="84" rx="3" fill="#6d3df5"/><rect x="162" y="60" width="20" height="60" rx="3" fill="#28ad78"/><rect x="184" y="28" width="28" height="92" rx="3" fill="#3479e9"/><rect x="214" y="46" width="22" height="74" rx="3" fill="#ef9650"/><rect x="238" y="54" width="26" height="66" rx="3" fill="#6d3df5"/><rect x="20" y="120" width="260" height="8" rx="3" fill="#4b27b8" opacity=".85"/><rect x="30" y="170" width="24" height="70" rx="3" fill="#3479e9"/><rect x="56" y="150" width="28" height="90" rx="3" fill="#ef9650"/><rect x="86" y="176" width="20" height="64" rx="3" fill="#6d3df5"/><rect x="108" y="158" width="26" height="82" rx="3" fill="#28ad78"/><rect x="136" y="168" width="22" height="72" rx="3" fill="#3479e9"/><rect x="160" y="152" width="28" height="88" rx="3" fill="#6d3df5"/><rect x="190" y="180" width="20" height="60" rx="3" fill="#ef9650"/><rect x="212" y="162" width="26" height="78" rx="3" fill="#28ad78"/><rect x="240" y="172" width="24" height="68" rx="3" fill="#3479e9"/><rect x="20" y="240" width="260" height="8" rx="3" fill="#4b27b8" opacity=".85"/><rect x="30" y="274" width="28" height="86" rx="3" fill="#28ad78"/><rect x="60" y="290" width="22" height="70" rx="3" fill="#6d3df5"/><rect x="84" y="268" width="26" height="92" rx="3" fill="#ef9650"/><rect x="112" y="298" width="20" height="62" rx="3" fill="#3479e9"/><rect x="134" y="276" width="28" height="84" rx="3" fill="#28ad78"/><rect x="164" y="284" width="24" height="76" rx="3" fill="#6d3df5"/><rect x="190" y="270" width="26" height="90" rx="3" fill="#3479e9"/><rect x="218" y="296" width="20" height="64" rx="3" fill="#ef9650"/><rect x="240" y="280" width="28" height="80" rx="3" fill="#28ad78"/><rect x="20" y="360" width="260" height="8" rx="3" fill="#4b27b8" opacity=".85"/></svg>
                    {/* Put your photo at public/images/library.jpg (it covers the shelf drawing) */}
                    <img src="/images/library.jpg" alt="" onError={(e) => e.currentTarget.remove()} />
                  </div>
                  <div className="floating-card savings-card">
                    <div className="floating-icon"><i className="bi bi-piggy-bank"></i></div>
                    <div><small>Financial goal</small><strong>Saving smart</strong></div>
                  </div>
                  <div className="floating-card investment-card">
                    <div className="floating-icon green"><i className="bi bi-graph-up-arrow"></i></div>
                    <div><small>Knowledge</small><strong>Investment</strong></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* CATEGORIES */}
        <section className="categories-section">
          <div className="container">
            <div className="section-heading">
              <span>Explore topics</span>
              <h2>Start with what you need to learn</h2>
              <p>Pick a topic to see books that cover it.</p>
            </div>
            <div className="row g-4">
              {CATEGORIES.map((c) => (
                <div className="col-6 col-lg-3" key={c.title}>
                  <Link to={"/books?search=" + encodeURIComponent(c.title)} className="category-card">
                    <div className="category-icon"><i className={"bi " + c.icon}></i></div>
                    <h3>{c.title}</h3>
                    <p>{c.text}</p>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* FEATURED BOOKS */}
        <section className="books-section">
          <div className="container">
            <div className="books-heading">
              <div>
                <span className="eyebrow">Our collection</span>
                <h2>Featured books</h2>
              </div>
              <Link to="/books" className="view-all-btn">
                View all books <i className="bi bi-arrow-right"></i>
              </Link>
            </div>
            <div className="row g-4">
              {featured.map((b) => (
                <div className="col-6 col-lg-3" key={b.id}>
                  <Link to={"/books/" + b.id} className="book-card">
                    <div className={"book-image " + b.color}>
                      {b.tag && <span className="book-tag">{b.tag}</span>}
                      <i className={"bi " + b.icon}></i>
                      <h3>{b.title[0]}<br />{b.title[1]}</h3>
                    </div>
                    <div className="book-content">
                      <h4>{b.name}</h4>
                      <p className="author">By {b.author}</p>
                      <div className="book-bottom">
                        <strong>Rs. {b.price}</strong>
                        <span className="go"><i className="bi bi-arrow-up-right"></i></span>
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SERVICES */}
        <section className="services-section" id="services">
          <div className="container">
            <div className="section-heading">
              <span>Our services</span>
              <h2>From finding a book to receiving it</h2>
              <p>Everything happens on one platform.</p>
            </div>
            <div className="row g-4">
              {SERVICES.map((s, i) => (
                <div className="col-md-6 col-lg-3" key={s.title}>
                  <div className="service-card">
                    <div className="step-no">{i + 1}</div>
                    <i className={"bi " + s.icon}></i>
                    <h3>{s.title}</h3>
                    <p>{s.text}</p>
                    {s.link && <Link to="/grievances" className="card-link">Submit a grievance</Link>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ABOUT */}
        <section className="about-section" id="about">
          <div className="container">
            <div className="row align-items-center g-5">
              <div className="col-lg-6">
                <span className="eyebrow">About FinLit</span>
                <h2>Making financial knowledge <span>accessible to everyone</span></h2>
                <p>FinLit is an online financial literacy bookstore that makes useful financial knowledge easier to find.</p>
                <p>We bring together learning resources and books on saving, budgeting, investment, banking, insurance and personal finance.</p>
                <Link to="/learn" className="primary-btn">
                  Explore financial learning <i className="bi bi-arrow-right"></i>
                </Link>
              </div>
              <div className="col-lg-6">
                <div className="about-visual">
                  <div className="about-icon"><i className="bi bi-lightbulb"></i></div>
                  <h3>Knowledge is the first step toward financial confidence.</h3>
                  <div className="about-points">
                    <div><i className="bi bi-check-circle-fill"></i> Easy access to financial information</div>
                    <div><i className="bi bi-check-circle-fill"></i> Search and discover useful books</div>
                    <div><i className="bi bi-check-circle-fill"></i> Convenient online services</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <HomeFooter />
    </>
  );
}
