import { useAuth } from "../../context/AuthContext";

// The top bar: mobile menu button, page heading, admin name.
export default function AdminNavbar({ title, subtitle, onToggleSidebar }) {
  const { user } = useAuth();
  return (
    <header className="topbar">
      <div className="d-flex align-items-center">
        <button className="mobile-menu" onClick={onToggleSidebar}>
          <i className="bi bi-list"></i>
        </button>
        <div className="page-heading">
          <h1>{title}</h1>
          <p>{subtitle}</p>
        </div>
      </div>

      <div className="admin-profile">
        <div className="admin-avatar"><i className="bi bi-person"></i></div>
        <div>
          <strong>{user?.name || "Administrator"}</strong>
          <span>Admin</span>
        </div>
      </div>
    </header>
  );
}
