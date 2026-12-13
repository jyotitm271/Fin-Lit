// The stat card used on Dashboard / Customers / Payments / Reports.
// The dashboard wraps the icon in an extra .stat-top div, so pass `top`.
export default function AdminCard({ icon, label, value, top = false }) {
  const iconBox = (
    <div className="stat-icon"><i className={"bi " + icon}></i></div>
  );
  return (
    <div className="stat-card">
      {top ? <div className="stat-top">{iconBox}</div> : iconBox}
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
    </div>
  );
}
