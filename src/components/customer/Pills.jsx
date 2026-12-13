const PAYMENT = { Paid: "green", Pending: "amber", Failed: "red" };
const ORDER = { Processing: "amber", Shipped: "blue", "Out for Delivery": "purple", Delivered: "green", Cancelled: "red" };
const GRIEVANCE = { Pending: "amber", "In Progress": "blue", Resolved: "green" };

export const PaymentPill = ({ status }) => <span className={"pill " + (PAYMENT[status] || "purple")}>{status}</span>;
export const OrderPill = ({ status }) => <span className={"pill " + (ORDER[status] || "purple")}>{status}</span>;
export const GrievancePill = ({ status }) => <span className={"pill " + (GRIEVANCE[status] || "purple")}>{status}</span>;
