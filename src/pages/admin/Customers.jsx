import { useEffect, useMemo, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import { adminApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { formatDate } from "../../utils/format";
import "../../styles/admin-customers.css";

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let cancelled = false;
    adminApi
      .customers()
      .then((res) => !cancelled && setCustomers(res.customers))
      .catch((e) => !cancelled && setError(apiError(e, "Could not load customers.")));
    return () => { cancelled = true; };
  }, []);
  const [search, setSearch] = useState("");

  const withOrders = customers.filter((c) => c.orders > 0);
  const totalSpending = customers.reduce((sum, c) => sum + Number(c.spending), 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customers
      .filter(
        (c) =>
          String(c.name || "").toLowerCase().includes(q) ||
          String(c.email || "").toLowerCase().includes(q) ||
          String(c.phone || "").toLowerCase().includes(q)
      )
      .sort((a, b) => Number(b.spending) - Number(a.spending));
  }, [customers, search]);

  return (
    <AdminLayout
      pageClass="page-admin-customers"
      title="Customers"
      subtitle="View registered customers and their purchasing activity."
    >
      {error && <div className="alert alert-danger">{error}</div>}
      <div className="stats-grid">
        <AdminCard icon="bi-people" label="Total Customers" value={customers.length} />
        <AdminCard icon="bi-bag-check" label="Customers With Orders" value={withOrders.length} />
        <AdminCard icon="bi-wallet2" label="Total Customer Spending" value={money(totalSpending)} />
      </div>

      <div className="filter-card">
        <div className="search-box">
          <i className="bi bi-search"></i>
          <input
            type="text"
            placeholder="Search customer name, email or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <h2>Customer List</h2>
          <span className="customer-count">
            {filtered.length + (filtered.length === 1 ? " customer" : " customers")}
          </span>
        </div>

        <div className="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th>Phone</th>
                <th>Orders</th>
                <th>Total Spending</th>
                <th>Registered</th>
              </tr>
            </thead>
            <tbody>
              {!filtered.length ? (
                <tr>
                  <td colSpan="5">
                    <div className="empty-state">
                      <i className="bi bi-people"></i>
                      <strong>No customers found</strong>
                      <div>Registered customers will appear here.</div>
                    </div>
                  </td>
                </tr>
              ) : (
                filtered.map((c) => {
                  const name = c.name || "Customer";
                  return (
                    <tr key={c.email}>
                      <td>
                        <div className="customer-cell">
                          <div className="customer-avatar">
                            {name.trim().charAt(0).toUpperCase() || "C"}
                          </div>
                          <div>
                            <div className="customer-name">{name}</div>
                            <div className="customer-email">{c.email || "-"}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="phone">{c.phone || "-"}</span></td>
                      <td><span className="orders-count">{Number(c.orders)}</span></td>
                      <td><span className="spending">{money(c.spending)}</span></td>
                      <td>
                        <span className="status-badge">
                          {formatDate(c.registeredDate)}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AdminLayout>
  );
}
