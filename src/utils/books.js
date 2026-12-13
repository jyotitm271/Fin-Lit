// Same labels the old booksStore used for the stock badges.
export function getStockInfo(stock) {
  stock = Number(stock) || 0;
  if (stock <= 0) return { text: "Sold Out", className: "stock-out" };
  if (stock <= 5) return { text: stock + " left", className: "stock-low" };
  return { text: stock + " available", className: "stock-good" };
}
