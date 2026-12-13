import "../../styles/admin-shared.css";

const PAYMENT = { Paid: "fl-b-green", Pending: "fl-b-amber", Failed: "fl-b-red" };
const ORDER = {
  Processing: "fl-b-amber", Shipped: "fl-b-blue", "Out for Delivery": "fl-b-purple",
  Delivered: "fl-b-green", Cancelled: "fl-b-red",
};
const GRIEVANCE = { Pending: "fl-b-amber", "In Progress": "fl-b-blue", Resolved: "fl-b-green" };

export const PaymentBadge = ({ status }) => <span className={"fl-badge " + (PAYMENT[status] || "fl-b-grey")}>{status}</span>;
export const OrderBadge = ({ status }) => <span className={"fl-badge " + (ORDER[status] || "fl-b-grey")}>{status}</span>;
export const GrievanceBadge = ({ status }) => <span className={"fl-badge " + (GRIEVANCE[status] || "fl-b-grey")}>{status}</span>;
