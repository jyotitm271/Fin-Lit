// Only small UI state lives in the browser now (e.g. "where to go after login").
// All business data (books, cart, orders, payments, users, grievances) is in PostgreSQL via the API.
export const KEYS = {
  redirect: "finlitRedirect",
};

export const readString = (key) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
export const writeString = (key, value) => {
  try { localStorage.setItem(key, value); } catch { /* ignore */ }
};
export const remove = (key) => {
  try { localStorage.removeItem(key); } catch { /* ignore */ }
};

export const money = (amount) => "Rs." + Number(amount || 0).toLocaleString();
