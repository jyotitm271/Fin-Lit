import axios from "axios";

// The Vite dev server proxies /api to the Django backend (see vite.config.js), so no CORS is needed
// in development. For a separately hosted API set VITE_API_URL, e.g. https://api.example.com/api
const TOKEN_KEY = "finlitToken";
const REFRESH_KEY = "finlitRefresh";
const BASE_URL = import.meta.env.VITE_API_URL || "/api";

// "Remember me" keeps the token across browser restarts (localStorage);
// otherwise it lives only for this tab (sessionStorage). It is a login token, not business data.
export const tokenStore = {
  get() {
    try {
      return sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  getRefresh() {
    try {
      return sessionStorage.getItem(REFRESH_KEY) || localStorage.getItem(REFRESH_KEY);
    } catch {
      return null;
    }
  },
  // `refresh` is the long-lived token the API uses to renew the short-lived access token.
  set(token, remember = false, refresh = null) {
    this.clear();
    try {
      const storage = remember ? localStorage : sessionStorage;
      storage.setItem(TOKEN_KEY, token);
      if (refresh) storage.setItem(REFRESH_KEY, refresh);
    } catch {
      /* storage blocked: the user simply has to log in again after a reload */
    }
  },
  // After a silent refresh: keep the new access token wherever the session already lives.
  setAccess(token) {
    try {
      const storage = localStorage.getItem(REFRESH_KEY) ? localStorage : sessionStorage;
      storage.setItem(TOKEN_KEY, token);
    } catch {
      /* ignore */
    }
  },
  clear() {
    try {
      [sessionStorage, localStorage].forEach((s) => {
        s.removeItem(TOKEN_KEY);
        s.removeItem(REFRESH_KEY);
      });
    } catch {
      /* ignore */
    }
  },
};

export const SESSION_EXPIRED_EVENT = "finlit:session-expired";

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token && !config.headers.Authorization) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Calls that must never trigger a silent refresh.
const AUTH_PATHS = ["/auth/login", "/auth/admin/login", "/auth/register", "/auth/refresh", "/auth/logout"];

// All requests that fail at the same moment share ONE refresh call.
let refreshing = null;
function refreshAccessToken() {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return Promise.reject(new Error("no refresh token"));
  if (!refreshing) {
    refreshing = axios
      .post(`${BASE_URL}/auth/refresh`, { refresh }, { timeout: 20000 })
      .then((res) => {
        // Ignore the result if the user logged out (or switched account) in the meantime.
        if (tokenStore.getRefresh() !== refresh) throw new Error("session changed");
        tokenStore.setAccess(res.data.token);
        return res.data.token;
      })
      .finally(() => {
        refreshing = null;
      });
  }
  return refreshing;
}

// A 401 while we hold a token means it expired or was revoked. Try to renew it once;
// if that fails, drop the session and tell the app.
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const original = error.config;
    if (error.response?.status === 401 && tokenStore.get()) {
      const isAuthCall = AUTH_PATHS.some((p) => original?.url?.startsWith(p));
      if (original && !original._retried && !isAuthCall && tokenStore.getRefresh()) {
        original._retried = true;
        try {
          const token = await refreshAccessToken();
          original.headers.Authorization = `Bearer ${token}`;
          return api(original);
        } catch {
          /* fall through: the session is really over */
        }
      }
      if (!isAuthCall || original?.url?.startsWith("/auth/me")) {
        tokenStore.clear();
        window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
      }
    }
    return Promise.reject(error);
  }
);

/** A readable message for any failed request. */
export function apiError(error, fallback = "Something went wrong. Please try again.") {
  if (error?.response?.data?.message) return error.response.data.message;
  if (error?.code === "ECONNABORTED") return "The server took too long to respond. Please try again.";
  if (error?.request && !error.response) return "Cannot reach the server. Please make sure the backend is running.";
  return fallback;
}

export default api;
