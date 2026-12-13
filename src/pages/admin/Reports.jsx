import { useCallback, useEffect, useState } from "react";
import AdminLayout from "../../components/admin/AdminLayout";
import AdminCard from "../../components/admin/AdminCard";
import { adminApi } from "../../api";
import { apiError } from "../../api/client";
import { money } from "../../utils/storage";
import { formatDate, formatDateTime } from "../../utils/format";
import "../../styles/admin-reports.css";
import "../../styles/admin-shared.css";

function Row({ label, value, badge }) {
  return (
    <div className="data-row">
      <span className="data-label">{label}</span>
      <span className={badge ? "badge " + badge : "data-value"}>{value}</span>
    </div>
  );
}

const TABS = [
  ["sales", "Sales"],
  ["payments", "Payments"],
  ["customers", "Customers"],
  ["inventory", "Inventory"],
  ["grievances", "Grievances"],
];

// ---- CSV export of whatever table is on screen
function toCsv(columns, rows) {
  const esc = (v) => {
    let s = v === null || v === undefined ? "" : String(v);
    if (/^[=+\-@]/.test(s)) s = "'" + s; // stops spreadsheet formula injection
    return `"${s.replace(/"/g, '""')}"`;
  };
  return [columns.map((c) => esc(c.label)).join(","), ...rows.map((r) => columns.map((c) => esc(c.value(r))).join(","))].join("\r\n");
}
function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function DataTable({ columns, rows, empty = "No data for this report." }) {
  return (
    <div className="fl-table-wrap">
      <table className="fl-table">
        <thead>
          <tr>{columns.map((c) => <th key={c.label} className={c.num ? "num" : ""}>{c.label}</th>)}</tr>
        </thead>
        <tbody>
          {!rows.length ? (
            <tr><td colSpan={columns.length} style={{ textAlign: "center", padding: 28, color: "#817d8f" }}>{empty}</td></tr>
          ) : (
            rows.map((r, i) => (
              <tr key={i}>{columns.map((c) => <td key={c.label} className={c.num ? "num" : ""}>{c.render ? c.render(r) : c.value(r)}</td>)}</tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}

const Summary = ({ items }) => (
  <div className="fl-summary">
    {items.map(([label, value]) => (<div key={label}><small>{label}</small><strong>{value}</strong></div>))}
  </div>
);

function DetailedReport({ type, data }) {
  const [csvName, columns, rows] = (() => {
    switch (type) {
      case "sales":
        return ["sales-by-book", [
          { label: "Book", value: (r) => r.name },
          { label: "Genre", value: (r) => r.genre },
          { label: "Copies sold", num: true, value: (r) => r.quantity },
          { label: "Revenue (Rs.)", num: true, value: (r) => r.revenue, render: (r) => money(r.revenue) },
        ], data.byBook];
      case "payments":
        return ["payments", [
          { label: "Reference", value: (r) => r.reference },
          { label: "Order", value: (r) => r.orderId },
          { label: "Customer", value: (r) => r.customer },
          { label: "Amount (Rs.)", num: true, value: (r) => r.amount, render: (r) => money(r.amount) },
          { label: "Status", value: (r) => r.status },
          { label: "Transaction ID", value: (r) => r.transactionId || "-" },
          { label: "Created", value: (r) => r.date, render: (r) => formatDateTime(r.date) },
          { label: "Verified", value: (r) => r.verifiedAt || "", render: (r) => formatDateTime(r.verifiedAt) },
        ], data.rows];
      case "customers":
        return ["customers", [
          { label: "Customer", value: (r) => r.name },
          { label: "Email", value: (r) => r.email },
          { label: "Phone", value: (r) => r.phone },
          { label: "Orders", num: true, value: (r) => r.orders },
          { label: "Spending (Rs.)", num: true, value: (r) => r.spending, render: (r) => money(r.spending) },
          { label: "Avg order (Rs.)", num: true, value: (r) => r.averageOrder, render: (r) => money(r.averageOrder) },
          { label: "Registered", value: (r) => r.registeredDate, render: (r) => formatDate(r.registeredDate) },
          { label: "Last order", value: (r) => r.lastOrderDate || "", render: (r) => formatDate(r.lastOrderDate) },
        ], data.rows];
      case "inventory":
        return ["inventory", [
          { label: "ID", value: (r) => r.id },
          { label: "Book", value: (r) => r.name },
          { label: "Genre", value: (r) => r.genre },
          { label: "Price (Rs.)", num: true, value: (r) => r.price, render: (r) => money(r.price) },
          { label: "Stock", num: true, value: (r) => r.stock },
          { label: "Status", value: (r) => r.status },
          { label: "Stock value (Rs.)", num: true, value: (r) => r.stockValue, render: (r) => money(r.stockValue) },
        ], data.rows];
      default:
        return ["grievances", [
          { label: "ID", value: (r) => r.id },
          { label: "Customer", value: (r) => r.customer },
          { label: "Order", value: (r) => r.orderId || "-" },
          { label: "Category", value: (r) => r.category },
          { label: "Subject", value: (r) => r.subject },
          { label: "Status", value: (r) => r.status },
          { label: "Submitted", value: (r) => r.createdAt, render: (r) => formatDateTime(r.createdAt) },
        ], data.rows];
    }
  })();

  let summary;
  if (type === "sales") {
    summary = [["Paid orders", data.summary.paidOrders], ["Revenue", money(data.summary.revenue)], ["Books sold", data.summary.booksSold], ["Average order", money(data.summary.averageOrderValue)]];
  } else if (type === "payments") {
    const s = data.summary;
    summary = [["Paid", `${s.Paid.count} (${money(s.Paid.amount)})`], ["Pending", `${s.Pending.count} (${money(s.Pending.amount)})`], ["Failed", `${s.Failed.count} (${money(s.Failed.amount)})`]];
  } else if (type === "customers") {
    summary = [["Customers", data.summary.totalCustomers], ["With orders", data.summary.withOrders], ["Total spending", money(data.summary.totalSpending)]];
  } else if (type === "inventory") {
    const s = data.summary;
    summary = [["Titles", s.titles], ["Units in stock", s.units], ["Stock value", money(s.stockValue)], ["Available", s.available], [`Low (≤${s.lowStockThreshold})`, s.low], ["Sold out", s.soldOut]];
  } else {
    const s = data.summary;
    summary = [["Total", s.total], ["Pending", s.Pending], ["In progress", s["In Progress"]], ["Resolved", s.Resolved]];
  }

  return (
    <>
      <Summary items={summary} />
      <div className="d-flex justify-content-end mb-2">
        <button className="fl-btn fl-btn-light" onClick={() => download(`finlit-${csvName}.csv`, toCsv(columns, rows))} disabled={!rows.length}>
          <i className="bi bi-download"></i> Export CSV
        </button>
      </div>
      <DataTable columns={columns} rows={rows} />

      {type === "sales" && (
        <>
          <h4 className="fl-section-title mt-4">Revenue by day</h4>
          <DataTable
            columns={[
              { label: "Date", value: (r) => r.date },
              { label: "Paid orders", num: true, value: (r) => r.orders },
              { label: "Revenue", num: true, value: (r) => r.revenue, render: (r) => money(r.revenue) },
            ]}
            rows={data.daily}
          />
          <h4 className="fl-section-title mt-4">Revenue by genre</h4>
          <DataTable
            columns={[
              { label: "Genre", value: (r) => r.genre },
              { label: "Copies", num: true, value: (r) => r.quantity },
              { label: "Revenue", num: true, value: (r) => r.revenue, render: (r) => money(r.revenue) },
            ]}
            rows={data.byGenre}
          />
        </>
      )}
      {type === "grievances" && data.byCategory.length > 0 && (
        <>
          <h4 className="fl-section-title mt-4">By category</h4>
          <DataTable columns={[{ label: "Category", value: (r) => r.category }, { label: "Complaints", num: true, value: (r) => r.count }]} rows={data.byCategory} />
        </>
      )}
    </>
  );
}

export default function Reports() {
  const [overview, setOverview] = useState(null);
  const [error, setError] = useState("");

  const [tab, setTab] = useState("sales");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailError, setDetailError] = useState("");
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    adminApi
      .report("overview")
      .then((res) => !cancelled && setOverview(res))
      .catch((e) => !cancelled && setError(apiError(e, "Could not load the report.")));
    return () => { cancelled = true; };
  }, []);

  const loadDetail = useCallback(async () => {
    setDetailLoading(true);
    setDetailError("");
    try {
      const params = {};
      if (from) params.from = from;
      if (to) params.to = to;
      setDetail(await adminApi.report(tab, params));
    } catch (e) {
      setDetail(null);
      setDetailError(apiError(e, "Could not load this report."));
    } finally {
      setDetailLoading(false);
    }
  }, [tab, from, to]);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadDetail();
  }, [loadDetail]);

  const o = overview;
  const dateFiltered = ["sales", "payments", "grievances"].includes(tab);

  return (
    <AdminLayout
      pageClass="page-admin-reports"
      title="Reports"
      subtitle="Review FinLit's overall sales, inventory and customer activity."
    >
      <div className="report-header">
        <div>
          <h2>FinLit Business Report</h2>
          <p>Summary of books, orders, revenue, customers and support activity.</p>
        </div>
        <button className="print-btn" onClick={() => window.print()}>
          <i className="bi bi-printer me-1"></i> Print Report
        </button>
      </div>

      {error && <div className="fl-alert fl-alert-error">{error}</div>}

      <div className="stats-grid">
        <AdminCard icon="bi-book" label="Total Books" value={o ? o.totals.books : "-"} />
        <AdminCard icon="bi-bag-check" label="Total Orders" value={o ? o.totals.orders : "-"} />
        <AdminCard icon="bi-cash-stack" label="Total Revenue" value={o ? money(o.totals.revenue) : "-"} />
        <AdminCard icon="bi-people" label="Customers" value={o ? o.totals.customers : "-"} />
      </div>

      {o && (
        <div className="report-grid">
          <div className="report-card">
            <div className="report-card-header"><h3>Order Status</h3><p>Current status of customer orders</p></div>
            <div className="report-body">
              <Row label="Processing" badge="badge-processing" value={o.orderStatus.Processing} />
              <Row label="Shipped" badge="badge-shipped" value={o.orderStatus.Shipped} />
              <Row label="Out for Delivery" badge="badge-shipped" value={o.orderStatus["Out for Delivery"]} />
              <Row label="Delivered" badge="badge-delivered" value={o.orderStatus.Delivered} />
            </div>
          </div>

          <div className="report-card">
            <div className="report-card-header"><h3>Sales Summary</h3><p>Financial activity from verified payments</p></div>
            <div className="report-body">
              <Row label="Paid Orders" value={o.sales.paidOrders} />
              <Row label="Pending Payments" value={o.sales.pendingPayments} />
              <Row label="Books Sold" value={o.sales.booksSold} />
              <Row label="Average Order Value" value={money(Math.round(o.sales.averageOrderValue))} />
            </div>
          </div>

          <div className="report-card">
            <div className="report-card-header"><h3>Inventory Status</h3><p>Current availability of books</p></div>
            <div className="report-body">
              <Row label="Available Stock" badge="badge-available" value={o.inventory.available} />
              <Row label="Low Stock" badge="badge-low" value={o.inventory.low} />
              <Row label="Sold Out" badge="badge-sold" value={o.inventory.soldOut} />
            </div>
          </div>

          <div className="report-card">
            <div className="report-card-header"><h3>Customer Grievances</h3><p>Current support and complaint status</p></div>
            <div className="report-body">
              <Row label="Total Grievances" value={o.grievances.total} />
              <Row label="Pending" value={o.grievances.Pending} />
              <Row label="In Progress" value={o.grievances["In Progress"]} />
              <Row label="Resolved" value={o.grievances.Resolved} />
            </div>
          </div>
        </div>
      )}

      <div className="report-header" style={{ marginTop: 30 }}>
        <div>
          <h2>Detailed Reports</h2>
          <p>Sales, payments, customers, inventory and grievances, straight from the database.</p>
        </div>
      </div>

      <div className="fl-tabs">
        {TABS.map(([key, label]) => (
          <button key={key} className={"fl-tab" + (tab === key ? " active" : "")} onClick={() => setTab(key)}>{label}</button>
        ))}
      </div>

      {dateFiltered && (
        <div className="fl-row" style={{ maxWidth: 420, marginBottom: 14 }}>
          <div className="fl-field" style={{ marginBottom: 0 }}>
            <label htmlFor="rep-from">From</label>
            <input id="rep-from" type="date" className="fl-input" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="fl-field" style={{ marginBottom: 0 }}>
            <label htmlFor="rep-to">To</label>
            <input id="rep-to" type="date" className="fl-input" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
      )}

      {detailError && <div className="fl-alert fl-alert-error">{detailError}</div>}
      {detailLoading && !detail && <div style={{ color: "#817d8f" }}>Loading report...</div>}
      {detail && detail.type === tab && <DetailedReport type={tab} data={detail} />}
    </AdminLayout>
  );
}
