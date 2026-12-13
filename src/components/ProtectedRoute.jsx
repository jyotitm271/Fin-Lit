import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { KEYS, writeString } from "../utils/storage";
import PageLoader from "./common/PageLoader";

// Customer pages: must be logged in as a customer (the server enforces this too).
export function CustomerRoute({ children }) {
  const { isLoggedIn, isCustomer, loading } = useAuth();
  const location = useLocation();
  if (loading) return <PageLoader />;
  if (!isLoggedIn) {
    writeString(KEYS.redirect, location.pathname + location.search);
    return <Navigate to="/login" replace />;
  }
  if (!isCustomer) return <Navigate to="/admin/dashboard" replace />;
  return children;
}

// Admin pages: role must be "admin".
export function AdminRoute({ children }) {
  const { isAdmin, loading } = useAuth();
  if (loading) return <PageLoader />;
  if (!isAdmin) return <Navigate to="/admin/login" replace state={{ denied: true }} />;
  return children;
}
