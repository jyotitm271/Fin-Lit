import { useState } from "react";
import AdminSidebar from "./AdminSidebar";
import AdminNavbar from "./AdminNavbar";

// Every admin page = sidebar + top bar + content.
// `pageClass` is the scoping class of that page's CSS file.
export default function AdminLayout({ pageClass, title, subtitle, children }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={pageClass}>
      <AdminSidebar open={open} onNavigate={() => setOpen(false)} />
      <main className="main">
        <AdminNavbar title={title} subtitle={subtitle} onToggleSidebar={() => setOpen(!open)} />
        <div className="content">{children}</div>
      </main>
    </div>
  );
}
