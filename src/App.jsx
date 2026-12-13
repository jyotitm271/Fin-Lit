import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { CartProvider } from "./context/CartContext";
import { CustomerRoute, AdminRoute } from "./components/ProtectedRoute";

// ---- Customer pages
import Home from "./pages/customer/Home";
import Login from "./pages/customer/Login";
import Register from "./pages/customer/Register";
import Learn from "./pages/customer/Learn";
import Books from "./pages/customer/Books";
import BookDetails from "./pages/customer/BookDetails";
import Cart from "./pages/customer/Cart";
import Checkout from "./pages/customer/Checkout";
import Payment from "./pages/customer/Payment";
import Receipt from "./pages/customer/Receipt";
import Orders from "./pages/customer/Orders";
import OrderTracking from "./pages/customer/OrderTracking";
import Grievances from "./pages/customer/Grievances";

// ---- Admin pages
import AdminLogin from "./pages/admin/AdminLogin";
import Dashboard from "./pages/admin/Dashboard";
import Customers from "./pages/admin/Customers";
import Payments from "./pages/admin/Payments";
import Reports from "./pages/admin/Reports";
import AdminOrders from "./pages/admin/AdminOrders";
import AdminBooks from "./pages/admin/AdminBooks";
import AdminGrievances from "./pages/admin/AdminGrievances";

const NotFound = () => (
  <div className="container py-5 text-center">
    <h1>Page not found</h1>
    <p><a href="/">Go to the home page</a></p>
  </div>
);

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <CartProvider>
          <Routes>
            {/* ---------- Customer ---------- */}
            <Route path="/" element={<Home />} />
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route path="/learn" element={<Learn />} />
            <Route path="/books" element={<Books />} />
            <Route path="/books/:id" element={<BookDetails />} />
            <Route path="/cart" element={<CustomerRoute><Cart /></CustomerRoute>} />
            <Route path="/checkout" element={<CustomerRoute><Checkout /></CustomerRoute>} />
            <Route path="/payment" element={<CustomerRoute><Payment /></CustomerRoute>} />
            <Route path="/receipt" element={<CustomerRoute><Receipt /></CustomerRoute>} />
            <Route path="/orders" element={<CustomerRoute><Orders /></CustomerRoute>} />
            <Route path="/order-tracking" element={<CustomerRoute><OrderTracking /></CustomerRoute>} />
            <Route path="/grievances" element={<CustomerRoute><Grievances /></CustomerRoute>} />

            {/* ---------- Admin ---------- */}
            <Route path="/admin" element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="/admin/login" element={<AdminLogin />} />
            <Route path="/admin/dashboard" element={<AdminRoute><Dashboard /></AdminRoute>} />
            <Route path="/admin/orders" element={<AdminRoute><AdminOrders /></AdminRoute>} />
            <Route path="/admin/books" element={<AdminRoute><AdminBooks /></AdminRoute>} />
            <Route path="/admin/customers" element={<AdminRoute><Customers /></AdminRoute>} />
            <Route path="/admin/payments" element={<AdminRoute><Payments /></AdminRoute>} />
            <Route path="/admin/grievances" element={<AdminRoute><AdminGrievances /></AdminRoute>} />
            <Route path="/admin/reports" element={<AdminRoute><Reports /></AdminRoute>} />

            <Route path="*" element={<NotFound />} />
          </Routes>
        </CartProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
