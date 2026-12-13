import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const MENU = [
  { title: "Main Menu", items: [
    { to: "/admin/dashboard", icon: "bi-grid-1x2", label: "Dashboard" },
    { to: "/admin/orders", icon: "bi-bag-check", label: "Orders" },
    { to: "/admin/books", icon: "bi-book", label: "Books" },
    { to: "/admin/customers", icon: "bi-people", label: "Customers" },
    { to: "/admin/payments", icon: "bi-credit-card", label: "Payments" },
    { to: "/admin/grievances", icon: "bi-chat-left-text", label: "Grievances" },
  ]},
  { title: "Analytics", items: [
    { to: "/admin/reports", icon: "bi-bar-chart", label: "Reports" },
  ]},
];

// `open` controls the mobile slide-in (the old "show" class on #sidebar).
export default function AdminSidebar({ open, onNavigate }) {
  const { adminLogout } = useAuth();
  const navigate = useNavigate();

  return (
    <aside className={"sidebar" + (open ? " show" : "")} id="sidebar">
      <div className="brand">
        <img src="/images/book logo.jpg" alt="FinLit Logo" />
        <div>
          <div className="brand-name">FinLit</div>
          <span className="admin-label">Administration</span>
        </div>
      </div>

      {MENU.map((group) => (
        <div key={group.title}>
          <div className="menu-title">{group.title}</div>
          {group.items.map((m) => (
            <NavLink
              key={m.to}
              to={m.to}
              onClick={onNavigate}
              className={({ isActive }) => (isActive ? "active" : "")}
            >
              <i className={"bi " + m.icon}></i> {m.label}
            </NavLink>
          ))}
        </div>
      ))}

      <div className="menu-title">Website</div>
      <Link to="/"><i className="bi bi-globe2"></i> View Website</Link>

      <div className="logout-side">
        <button onClick={() => { adminLogout(); navigate("/"); }}>
          <i className="bi bi-box-arrow-right me-1"></i> Logout
        </button>
      </div>
    </aside>
  );
}
