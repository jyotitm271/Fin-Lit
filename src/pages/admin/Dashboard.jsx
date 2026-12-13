import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import { adminApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { formatDate } from "../../utils/format";
import "../../styles/admin-dashboard.css";
import "../../styles/admin-shared.css";

const STATUSES = [
  ["Processing", "Processing"],
  ["Shipped", "Shipped"],
  ["Out for Delivery", "Out for Delivery"],
  ["Delivered", "Delivered"],
];

export default function Dashboard() {
  // Everything on this page comes from PostgreSQL through /api/admin/dashboard.
  // Revenue counts only payments an administrator has verified as Paid.
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    adminApi
      .dashboard()
      .then((res) => !cancelled && setData(res))
      .catch((e) => !cancelled && setError(apiError(e, "Could not load the dashboard.")));
    return () => { cancelled = true; };
  }, []);

  const t = data?.totals || { books: 0, orders: 0, customers: 0, revenue: 0, lowStockBooks: 0, pendingPayments: 0 };
  const lowStockList = data?.lowStockBooks || [];
  const recentOrders = data?.recentOrders || [];
  const orderStatus = data?.orderStatus || {};

  return (
    <AdminLayout
      pageClass="page-admin-dashboard"
      title="Dashboard"
      subtitle="Welcome back. Here's your store overview."
    >
      {error && <div className="fl-alert fl-alert-error">{error}</div>}
      {data && t.pendingPayments > 0 && (
        <div className="fl-alert fl-alert-info">
          <i className="bi bi-hourglass-split me-1"></i>
          {t.pendingPayments} payment{t.pendingPayments === 1 ? " is" : "s are"} waiting for verification.{" "}
          <Link to="/admin/payments">Review payments</Link>
        </div>
      )}

      <div className="stats-grid stats-5">
        <AdminCard top icon="bi-book" label="Total Books" value={t.books} />
        <AdminCard top icon="bi-bag-check" label="Total Orders" value={t.orders} />
        <AdminCard top icon="bi-people" label="Total Customers" value={t.customers} />
        <AdminCard top icon="bi-cash-stack" label="Total Revenue" value={money(t.revenue)} />
        <AdminCard top icon="bi-exclamation-triangle" label="Low Stock Books" value={t.lowStockBooks} />
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-header">
            <h3>Recent Orders</h3>
            <Link to="/admin/orders" className="view-link">View All</Link>
          </div>
          <div>
            {!t.orders ? (
              <div className="empty-small">
                <i className="bi bi-bag-x" style={{ fontSize: 28 }}></i>
                <br /><br />
                No orders have been placed yet.
              </div>
            ) : (
              recentOrders.map((order) => (
                <div className="order-row" key={order.orderId}>
                  <div>
                    <div className="order-id">{order.orderId}</div>
                    <div className="customer-name">{order.userName || "-"}</div>
                  </div>
                  <div className="customer-name">{formatDate(order.orderDate)}</div>
                  <div className="amount">{money(order.total)}</div>
                  <div><span className="status">{order.orderStatus || "Processing"}</span></div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header"><h3>Quick Actions</h3></div>
          <div className="quick-actions">
            <Link to="/admin/books" className="quick-action">
              <i className="bi bi-plus-circle"></i><span>Add Book</span>
            </Link>
            <Link to="/admin/orders" className="quick-action">
              <i className="bi bi-bag-plus"></i><span>Manage Orders</span>
            </Link>
            <Link to="/admin/customers" className="quick-action">
              <i className="bi bi-person-plus"></i><span>Customers</span>
            </Link>
            <Link to="/admin/reports" className="quick-action">
              <i className="bi bi-file-earmark-bar-graph"></i><span>View Reports</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="dashboard-grid">
        <div className="panel">
          <div className="panel-header">
            <h3>Low Stock Alert</h3>
            <Link to="/admin/books" className="view-link">Manage Books</Link>
          </div>
          <div>
            {!lowStockList.length ? (
              <div className="empty-small">
                <i className="bi bi-check-circle" style={{ fontSize: 28 }}></i>
                <br /><br />
                No low-stock books.
              </div>
            ) : (
              lowStockList.map((book) => {
                const stock = Number(book.stock);
                return (
                  <div className="stock-item" key={book.id}>
                    <div className="stock-name">{book.name}</div>
                    <span className={"stock-count" + (stock === 0 ? " sold-out" : "")}>
                      {stock === 0 ? "Sold Out" : stock + " left"}
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="panel">
          <div className="panel-header"><h3>Order Status</h3></div>
          <div className="status-grid">
            {STATUSES.map(([value, label]) => (
              <div className="status-box" key={value}>
                <div className="status-number">
                  {orderStatus[value] || 0}
                </div>
                <div className="status-text">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </AdminLayout>
  );
}
