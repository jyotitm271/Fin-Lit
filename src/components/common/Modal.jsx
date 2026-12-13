import { useEffect } from "react";
import "../../styles/admin-shared.css";

// Simple dialog: closes on Esc or backdrop click. Footer buttons are passed as `footer`.
export default function Modal({ title, onClose, children, footer, wide = false }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fl-backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={"fl-modal" + (wide ? " fl-modal-wide" : "")} role="dialog" aria-modal="true" aria-label={title}>
        <div className="fl-modal-head">
          <h3>{title}</h3>
          <button type="button" className="fl-modal-x" onClick={onClose} aria-label="Close">
            <i className="bi bi-x-lg"></i>
          </button>
        </div>
        <div className="fl-modal-body">{children}</div>
        {footer && <div className="fl-modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
