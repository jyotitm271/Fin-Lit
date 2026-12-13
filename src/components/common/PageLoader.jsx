export default function PageLoader({ text = "Loading..." }) {
  return (
    <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "60vh", color: "#625f70" }} role="status">
      <div className="spinner-border spinner-border-sm me-2" aria-hidden="true"></div>
      {text}
    </div>
  );
}
