// Payment wording that is honest about the verification step.
export function paymentLabel(order) {
  if (order.orderStatus === "Cancelled") return "Cancelled";
  if (order.paymentStatus === "Pending" && order.payment?.submittedAt) return "Awaiting verification";
  return order.paymentStatus;
}
