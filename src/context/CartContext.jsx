import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { toGaItems, trackEvent } from "../lib/analytics";

const CartContext = createContext();

const STORAGE_KEY = "px_cart_v2";

const readCart = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && item.id && Number(item.price) >= 0);
  } catch {
    return [];
  }
};

export const useCart = () => useContext(CartContext);

export const CartProvider = ({ children }) => {
  const [cartItems, setCartItems] = useState(readCart);
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cartItems));
    } catch {
      // El carrito sigue en memoria si el navegador bloquea storage.
    }
  }, [cartItems]);

  const addToCart = (product) => {
    if (!product?.id) return;
    const maxStock = Number(product.stock) || 0;
    if (maxStock <= 0) return;
    const existingItem = cartItems.find((item) => item.id === product.id);
    if (existingItem && existingItem.quantity >= maxStock) return;

    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        if (existing.quantity >= maxStock) return prev;
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, quantity: item.quantity + 1, stock: maxStock }
            : item
        );
      }
      return [...prev, { ...product, quantity: 1 }];
    });
    setIsSidebarOpen(true);
    trackEvent("add_to_cart", {
      currency: "USD",
      value: Number(product.price) || 0,
      items: toGaItems([product]),
    });
  };

  const removeFromCart = (id) => {
    setCartItems((prev) => prev.filter((item) => item.id !== id));
  };

  const decreaseQuantity = (id) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.id === id);
      if (!existing) return prev;
      if (existing.quantity > 1) {
        return prev.map((item) =>
          item.id === id ? { ...item, quantity: item.quantity - 1 } : item
        );
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearCart = () => setCartItems([]);
  const toggleSidebar = () => setIsSidebarOpen((prev) => !prev);

  const cartTotal = useMemo(
    () =>
      cartItems.reduce(
        (total, item) => total + Number(item.price || 0) * Number(item.quantity || 0),
        0
      ),
    [cartItems]
  );

  const cartCount = useMemo(
    () => cartItems.reduce((total, item) => total + Number(item.quantity || 0), 0),
    [cartItems]
  );

  return (
    <CartContext.Provider
      value={{
        cartItems,
        addToCart,
        removeFromCart,
        decreaseQuantity,
        clearCart,
        cartTotal,
        cartCount,
        isSidebarOpen,
        setIsSidebarOpen,
        toggleSidebar,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};
