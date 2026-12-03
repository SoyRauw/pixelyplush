import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { getMainImage } from "../lib/images";
import { formatMoney, formatProductMeta, formatSize } from "../lib/format";
import BsPrice, { RefTag } from "./PriceBs";

export default function CartSidebar() {
  const {
    isSidebarOpen,
    setIsSidebarOpen,
    cartItems,
    addToCart,
    decreaseQuantity,
    removeFromCart,
    cartTotal,
    cartCount,
  } = useCart();
  const navigate = useNavigate();
  const closeRef = useRef(null);

  useEffect(() => {
    if (!isSidebarOpen) return undefined;
    const handleKey = (event) => {
      if (event.key === "Escape") setIsSidebarOpen(false);
    };
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKey);
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKey);
    };
  }, [isSidebarOpen, setIsSidebarOpen]);

  if (!isSidebarOpen) return null;

  const goCheckout = () => {
    setIsSidebarOpen(false);
    navigate("/checkout");
  };

  return (
    <>
      <div
        className="arc-cart-overlay"
        onClick={() => setIsSidebarOpen(false)}
        aria-hidden="true"
      />
      <aside
        className="arc-cart"
        role="dialog"
        aria-modal="true"
        aria-label="Tu mochila de pedido"
      >
        <div className="arc-cart__header">
          <h2 className="arc-cart__title">
            Inventario {cartCount > 0 ? `· ${cartCount}` : ""}
          </h2>
          <button
            type="button"
            className="arc-cart__close"
            onClick={() => setIsSidebarOpen(false)}
            ref={closeRef}
            aria-label="Cerrar mochila"
          >
            ✕
          </button>
        </div>

        <div className="arc-cart__items">
          {cartItems.length === 0 ? (
            <div className="arc-empty">
              <div className="arc-empty__icon" aria-hidden="true">▣</div>
              <h3>Mochila vacía</h3>
              <p>Todavía no has elegido tu compañero.</p>
              <Link
                to="/tienda"
                className="arc-btn arc-btn--sm"
                onClick={() => setIsSidebarOpen(false)}
              >
                Ir a la tienda
              </Link>
            </div>
          ) : (
            cartItems.map((item) => (
              <div className="arc-cart__item" key={item.id}>
                <img src={getMainImage(item)} alt={item.name} />
                <div>
                  <div className="arc-cart__item-name">{item.name}</div>
                  <div className="arc-cart__item-meta">
                    {item.category ? formatProductMeta(item) : formatSize(item.size_cm)} · {formatMoney(item.price)} c/u
                  </div>
                  <div className="arc-qty">
                    <button
                      type="button"
                      onClick={() => decreaseQuantity(item.id)}
                      aria-label={`Quitar una unidad de ${item.name}`}
                    >
                      −
                    </button>
                    <span>{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => addToCart(item)}
                      disabled={item.quantity >= Number(item.stock || 0)}
                      aria-label={`Agregar una unidad de ${item.name}`}
                    >
                      +
                    </button>
                  </div>
                  {item.quantity >= Number(item.stock || 0) && (
                    <div className="arc-cart__item-meta" style={{ color: "#ff8fa0" }}>
                      Máximo disponible: {item.stock}
                    </div>
                  )}
                  <div className="arc-cart__item-price">
                    {formatMoney(Number(item.price) * item.quantity)}
                  </div>
                </div>
                <button
                  type="button"
                  className="arc-cart__remove"
                  onClick={() => removeFromCart(item.id)}
                  aria-label={`Eliminar ${item.name}`}
                >
                  ✕
                </button>
              </div>
            ))
          )}
        </div>

        <div className="arc-cart__footer">
          <div className="arc-cart__total">
            <span>Total</span>
            <strong>
              {formatMoney(cartTotal)}
              <RefTag />
              <BsPrice usd={cartTotal} ceil />
            </strong>
          </div>
          <button
            type="button"
            className="arc-btn arc-btn--block"
            disabled={cartItems.length === 0}
            onClick={goCheckout}
          >
            Finalizar pedido
          </button>
          <p className="arc-cart__note">
            El envío se coordina al confirmar tu pedido por WhatsApp.
          </p>
        </div>
      </aside>
    </>
  );
}
