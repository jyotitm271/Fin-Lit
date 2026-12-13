import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { authApi } from "../api";
import { SESSION_EXPIRED_EVENT, tokenStore } from "../api/client";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null); // { id, name, email, phone, role }
  // While a stored token is being checked with the server, route guards must wait.
  const [loading, setLoading] = useState(() => !!tokenStore.get());

  // Session validation on page load: the server confirms the token is still valid.
  useEffect(() => {
    if (!tokenStore.get()) return undefined;
    let cancelled = false;
    authApi
      .me()
      .then((res) => !cancelled && setUser(res.user))
      .catch(() => {
        if (!cancelled) tokenStore.clear();
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, []);

  // The API client reports an expired / revoked token.
  useEffect(() => {
    const onExpired = () => setUser(null);
    window.addEventListener(SESSION_EXPIRED_EVENT, onExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, onExpired);
  }, []);

  // ---------- Customer (all three throw an Error whose message comes from the server)
  const login = useCallback(async (email, password, remember = false) => {
    const res = await authApi.login({ email, password });
    tokenStore.set(res.token, remember, res.refresh);
    setUser(res.user);
    return res.user;
  }, []);

  const register = useCallback(async (form) => {
    const res = await authApi.register(form);
    tokenStore.set(res.token, false, res.refresh);
    setUser(res.user);
    return res.user;
  }, []);

  // ---------- Admin
  const adminLogin = useCallback(async (email, password) => {
    const res = await authApi.adminLogin({ email, password });
    tokenStore.set(res.token, false, res.refresh);
    setUser(res.user);
    return res.user;
  }, []);

  // Real logout: the server revokes the token, then the browser forgets it.
  const logout = useCallback(() => {
    const token = tokenStore.get();
    const refresh = tokenStore.getRefresh();
    tokenStore.clear();
    setUser(null);
    if (token || refresh) authApi.logout(token, refresh).catch(() => {});
  }, []);

  const value = useMemo(
    () => ({
      user,
      loading,
      isLoggedIn: !!user,
      isCustomer: user?.role === "customer",
      isAdmin: user?.role === "admin",
      login,
      register,
      logout,
      adminLogin,
      adminLogout: logout,
    }),
    [user, loading, login, register, logout, adminLogin]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext);
