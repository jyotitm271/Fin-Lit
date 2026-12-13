import api from "./client";

const data = (promise) => promise.then((r) => r.data);

export const authApi = {
  register: (body) => data(api.post("/auth/register", body)),
  login: (body) => data(api.post("/auth/login", body)),
  adminLogin: (body) => data(api.post("/auth/admin/login", body)),
  me: () => data(api.get("/auth/me")),
  // Tokens are passed explicitly because the caller clears them straight afterwards. The refresh
  // token lets the server end the session even if the access token has already expired.
  logout: (token, refresh) =>
    data(api.post("/auth/logout", refresh ? { refresh } : null, token ? { headers: { Authorization: `Bearer ${token}` } } : undefined)),
};

export const booksApi = {
  list: (params) => data(api.get("/books", { params })),
  get: (id) => data(api.get(`/books/${encodeURIComponent(id)}`)),
  create: (body) => data(api.post("/books", body)),
  update: (id, body) => data(api.put(`/books/${encodeURIComponent(id)}`, body)),
  remove: (id) => data(api.delete(`/books/${encodeURIComponent(id)}`)),
};

export const cartApi = {
  get: () => data(api.get("/cart")),
  add: (bookId, quantity = 1) => data(api.post("/cart/items", { bookId, quantity })),
  setQuantity: (bookId, quantity) => data(api.put(`/cart/items/${encodeURIComponent(bookId)}`, { quantity })),
  remove: (bookId) => data(api.delete(`/cart/items/${encodeURIComponent(bookId)}`)),
  buyNow: (bookId, quantity) => data(api.post("/cart/buy-now", { bookId, quantity })),
  validate: () => data(api.post("/cart/validate")),
};

export const ordersApi = {
  create: (delivery) => data(api.post("/orders", { delivery })),
  list: () => data(api.get("/orders")),
  get: (orderId) => data(api.get(`/orders/${orderId}`)),
  cancel: (orderId) => data(api.post(`/orders/${orderId}/cancel`)),
  receipt: (orderId) => data(api.get(`/orders/${orderId}/receipt`)),
  getPayment: (orderId) => data(api.get(`/orders/${orderId}/payment`)),
  submitPayment: (orderId, body) => data(api.post(`/orders/${orderId}/payment`, body)),
};

export const grievancesApi = {
  create: (body) => data(api.post("/grievances", body)),
  list: () => data(api.get("/grievances")),
};

export const adminApi = {
  dashboard: () => data(api.get("/admin/dashboard")),
  customers: () => data(api.get("/admin/customers")),
  orders: (params) => data(api.get("/admin/orders", { params })),
  order: (orderId) => data(api.get(`/admin/orders/${orderId}`)),
  updateOrderStatus: (orderId, body) => data(api.patch(`/admin/orders/${orderId}/status`, body)),
  payments: (params) => data(api.get("/admin/payments", { params })),
  verifyPayment: (reference, body) => data(api.post(`/admin/payments/${reference}/verify`, body)),
  rejectPayment: (reference, body) => data(api.post(`/admin/payments/${reference}/reject`, body)),
  grievances: (params) => data(api.get("/admin/grievances", { params })),
  respondGrievance: (id, body) => data(api.patch(`/admin/grievances/${id}`, body)),
  report: (type, params) => data(api.get(`/admin/reports/${type}`, { params })),
};

export const financialKnowledgeApi = {
  pillars: () => data(api.get("/knowledge/pillars")),
  topics: (params) => data(api.get("/knowledge/topics", { params })),
  problems: () => data(api.get("/knowledge/problems")),
  books: (params) => data(api.get("/knowledge/books", { params })),
  book: (knowledgeId) => data(api.get(`/knowledge/books/${encodeURIComponent(knowledgeId)}`)),
  matchProblem: (text) => data(api.post("/knowledge/match-problem", { text })),
  problemBooks: (problemId) => data(api.get(`/knowledge/problems/${encodeURIComponent(problemId)}/books`)),
  recommend: (body) => data(api.post("/knowledge/recommendations", body)),
};
