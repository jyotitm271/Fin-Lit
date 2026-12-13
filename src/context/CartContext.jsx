import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { cartApi, } from "../api";
import { apiError } from "../api/client";
import { useAuth } from "./AuthContext";

const CartContext = createContext(null);

const EMPTY = { items: [], itemCount: 0, subtotal: 0, deliveryCharge: 0, total: 0, adjusted: false };

// The cart lives in PostgreSQL (per customer). This context just mirrors it for the pages.
export function CartProvider({ children }) {
  const { user, isCustomer } = useAuth();
  const [cart, setCart] = useState(EMPTY);
  const [loading, setLoading] = useState(false);
  const userId = user?.id;

  const refresh = useCallback(async () => {
    if (!isCustomer) {
      setCart(EMPTY);
      return EMPTY;
    }
    setLoading(true);
    try {
      const res = await cartApi.get();
      setCart(res.cart);
      return res.cart;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, [isCustomer]);

  // Load the cart when a customer logs in, empty it on logout / account change.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    refresh();
  }, [refresh, userId]);

  // Each action returns an error message string, or null on success (same contract as before).
  const run = useCallback(async (action) => {
    try {
      const res = await action();
      setCart(res.cart);
      return null;
    } catch (error) {
      return apiError(error);
    }
  }, []);

  const addToCart = useCallback((book, quantity = 1) => run(() => cartApi.add(book.id, quantity)), [run]);
  const buyNow = useCallback((book, quantity) => run(() => cartApi.buyNow(book.id, quantity)), [run]);
  const removeItem = useCallback((bookId) => run(() => cartApi.remove(bookId)), [run]);

  // Returns { error, notice } - notice is set when the server lowered the quantity to the stock.
  const updateQuantity = useCallback(async (bookId, quantity) => {
    try {
      const res = await cartApi.setQuantity(bookId, quantity);
      setCart(res.cart);
      return { error: null, notice: res.notice || null };
    } catch (error) {
      return { error: apiError(error), notice: null };
    }
  }, []);

  const value = useMemo(
    () => ({ cart, loading, cartCount: cart.itemCount, refresh, addToCart, buyNow, removeItem, updateQuantity }),
    [cart, loading, refresh, addToCart, buyNow, removeItem, updateQuantity]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => useContext(CartContext);
