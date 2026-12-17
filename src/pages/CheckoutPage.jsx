import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { useRate } from "../context/RateContext";
import { useSound } from "../context/SoundContext";
import { supabase } from "../lib/supabase";
import { getMainImage } from "../lib/images";
import { formatMoney, formatProductMeta, formatSize } from "../lib/format";
import BsPrice, { RateNote, RefTag } from "../components/PriceBs";
import Seo from "../components/Seo";
import { toGaItems, trackEvent } from "../lib/analytics";

export default function CheckoutPage() {
  const { cartItems, cartTotal, clearCart } = useCart();
  const { settings } = useSettings();
  const { rate } = useRate();
  const { play } = useSound();
  const navigate = useNavigate();
  const clientRequestId = useRef(
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `web-${Date.now()}`
  );
  const beginCheckoutTracked = useRef(false);
  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    cedula: "",
    shippingMethod: "national",
    agency: "MRW",
    address: "",
    city: "Maracaibo",
    notes: "",
    paymentMethod: settings.payments?.[0] || "Pago Móvil",
    acceptPrivacy: false,
    website: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (beginCheckoutTracked.current || cartItems.length === 0) return;
    beginCheckoutTracked.current = true;
    trackEvent("begin_checkout", {
      currency: "USD",
      value: Number(cartTotal) || 0,
      items: toGaItems(cartItems),
    });
  }, [cartItems, cartTotal]);

  const agencies = settings.shipping?.national?.agencies || ["MRW", "Tealca", "Zoom", "Domesa"];
  const payments = settings.payments?.length ? settings.payments : ["Pago Móvil", "Zelle", "Binance"];

  const shippingLabel = useMemo(() => {
    if (form.shippingMethod === "delivery_maracaibo") return "Delivery Maracaibo";
    if (form.shippingMethod === "pickup") return "Retiro coordinado";
    return "Envío nacional";
  }, [form.shippingMethod]);

  const update = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const fail = (message) => {
    setError(message);
    play("error");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (form.website) return;
    if (!form.name.trim() || !form.phone.trim()) {
      fail("Tu nombre y WhatsApp son obligatorios.");
      return;
    }
    if (form.shippingMethod !== "pickup" && (!form.address.trim() || !form.city.trim())) {
      fail("Completa la dirección y la ciudad para coordinar el envío.");
      return;
    }
    if (!form.acceptPrivacy) {
      fail("Acepta la política de privacidad para continuar.");
      return;
    }
    if (cartItems.length === 0) {
      fail("Tu mochila está vacía.");
      return;
    }

    setLoading(true);
    const items = cartItems.map((item) => ({
      plushie_id: item.id,
      quantity: Number(item.quantity),
    }));
    const customer = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      cedula: form.cedula.trim() || null,
      accepts_marketing: false,
    };
    const shipping = {
      method: form.shippingMethod,
      agency: form.shippingMethod === "national" ? form.agency : null,
      address: form.shippingMethod === "pickup" ? null : form.address.trim(),
      city: form.shippingMethod === "pickup" ? null : form.city.trim(),
      exchange_rate: rate || null,
    };

    const { data, error: rpcError } = await supabase.rpc("create_order", {
      p_customer: customer,
      p_items: items,
      p_shipping: shipping,
      p_payment_method: form.paymentMethod,
      p_notes: form.notes.trim() || null,
      p_client_request_id: clientRequestId.current,
    });

    if (rpcError) {
      setLoading(false);
      fail(
        rpcError.message?.includes("stock")
          ? "Uno de los productos se quedó sin stock. Revisa tu mochila e intenta de nuevo."
          : rpcError.message || "No pudimos crear el pedido. Intenta de nuevo."
      );
      return;
    }

    clearCart();
    play("success");
    navigate(`/pedido/${data.code}`, { replace: true, state: { order: data } });
  };

  if (cartItems.length === 0) {
    return (
      <div className="arc-app">
        <main className="arc-main arc-container arc-page">
          <div className="arc-empty">
            <div className="arc-empty__icon" aria-hidden="true">▣</div>
            <h3>Tu mochila está vacía</h3>
            <p>Elige un producto antes de finalizar el pedido.</p>
            <Link to="/tienda" className="arc-btn arc-btn--sm">
              Ir a la tienda
            </Link>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="arc-app">
      <Seo
        title="Finalizar pedido | Pixel & Plush"
        description="Completa tu pedido en Pixel & Plush: datos de entrega, método de pago y confirmación por WhatsApp."
        path="/checkout"
        noindex
        canonical={false}
      />

      <main className="arc-main">
        <div className="arc-container arc-checkout">
          <div className="arc-breadcrumbs">
            <Link to="/tienda">Tienda</Link>
            <span>/</span>
            <span>Finalizar pedido</span>
          </div>
          <h1 className="arc-title" style={{ marginBottom: 8 }}>
            Configura tu pedido
          </h1>
          <p className="arc-subtitle" style={{ marginBottom: 28 }}>
            Revisa tus datos, elige la ruta y confirma por WhatsApp. El stock se
            reserva al crear el pedido.
          </p>

          <form onSubmit={handleSubmit}>
            <div className="arc-checkout__grid">
              <div className="arc-checkout__panel">
                <div className="arc-form">
                  <div className="arc-form__row">
                    <div className="arc-field">
                      <label className="arc-label" htmlFor="ck-name">Nombre completo *</label>
                      <input
                        id="ck-name"
                        className="arc-input"
                        value={form.name}
                        onChange={update("name")}
                        autoComplete="name"
                        required
                      />
                    </div>
                    <div className="arc-field">
                      <label className="arc-label" htmlFor="ck-phone">WhatsApp *</label>
                      <input
                        id="ck-phone"
                        className="arc-input"
                        value={form.phone}
                        onChange={update("phone")}
                        autoComplete="tel"
                        placeholder="0414-0000000"
                        required
                      />
                    </div>
                  </div>

                  <div className="arc-form__row">
                    <div className="arc-field">
                      <label className="arc-label" htmlFor="ck-email">Correo (opcional)</label>
                      <input
                        id="ck-email"
                        className="arc-input"
                        type="email"
                        value={form.email}
                        onChange={update("email")}
                        autoComplete="email"
                      />
                    </div>
                    <div className="arc-field">
                      <label className="arc-label" htmlFor="ck-cedula">Cédula (opcional)</label>
                      <input
                        id="ck-cedula"
                        className="arc-input"
                        value={form.cedula}
                        onChange={update("cedula")}
                        inputMode="numeric"
                      />
                    </div>
                  </div>

                  <div className="arc-field">
                    <label className="arc-label" htmlFor="ck-shipping">Método de entrega</label>
                    <select
                      id="ck-shipping"
                      className="arc-select"
                      value={form.shippingMethod}
                      onChange={update("shippingMethod")}
                    >
                      <option value="national">Envío nacional</option>
                      <option value="delivery_maracaibo">Delivery en Maracaibo</option>
                      <option value="pickup">Retiro coordinado</option>
                    </select>
                  </div>

                  {form.shippingMethod === "national" && (
                    <div className="arc-field">
                      <label className="arc-label" htmlFor="ck-agency">Agencia preferida</label>
                      <select
                        id="ck-agency"
                        className="arc-select"
                        value={form.agency}
                        onChange={update("agency")}
                      >
                        {agencies.map((agency) => (
                          <option key={agency} value={agency}>{agency}</option>
                        ))}
                      </select>
                    </div>
                  )}

                  {form.shippingMethod !== "pickup" && (
                    <div className="arc-form__row">
                      <div className="arc-field">
                        <label className="arc-label" htmlFor="ck-city">Ciudad *</label>
                        <input
                          id="ck-city"
                          className="arc-input"
                          value={form.city}
                          onChange={update("city")}
                          autoComplete="address-level2"
                          required
                        />
                      </div>
                      <div className="arc-field">
                        <label className="arc-label" htmlFor="ck-address">Dirección *</label>
                        <input
                          id="ck-address"
                          className="arc-input"
                          value={form.address}
                          onChange={update("address")}
                          autoComplete="street-address"
                          required
                        />
                      </div>
                    </div>
                  )}

                  <div className="arc-field">
                    <label className="arc-label" htmlFor="ck-payment">Método de pago</label>
                    <select
                      id="ck-payment"
                      className="arc-select"
                      value={form.paymentMethod}
                      onChange={update("paymentMethod")}
                    >
                      {payments.map((method) => (
                        <option key={method} value={method}>{method}</option>
                      ))}
                    </select>
                  </div>

                  <div className="arc-field">
                    <label className="arc-label" htmlFor="ck-notes">Notas para el pedido</label>
                    <textarea
                      id="ck-notes"
                      className="arc-textarea"
                      value={form.notes}
                      onChange={update("notes")}
                      placeholder="Color, referencia, horario o cualquier detalle..."
                    />
                  </div>

                  <label className="arc-checkbox">
                    <input
                      type="checkbox"
                      checked={form.acceptPrivacy}
                      onChange={update("acceptPrivacy")}
                    />
                    <span>
                      Acepto la <Link to="/privacidad" style={{ color: "var(--arc-cyan)" }}>política de privacidad</Link> y
                      el tratamiento de mis datos para gestionar el pedido.
                    </span>
                  </label>

                  <input
                    type="text"
                    name="website"
                    value={form.website}
                    onChange={update("website")}
                    tabIndex={-1}
                    autoComplete="off"
                    className="arc-hidden"
                    aria-hidden="true"
                  />

                  {error && <p className="arc-form__error">{error}</p>}

                  <button type="submit" className="arc-btn" disabled={loading}>
                    {loading ? "Creando pedido..." : "Confirmar pedido"}
                  </button>
                </div>
              </div>

              <aside className="arc-summary">
                <h2>Resumen del pedido</h2>
                <div className="arc-summary__items">
                  {cartItems.map((item) => (
                    <div className="arc-summary__item" key={item.id}>
                      <img src={getMainImage(item)} alt="" />
                      <span>
                        {item.quantity}x {item.name}
                        <br />
                        <small>
                          {item.category ? formatProductMeta(item) : formatSize(item.size_cm)}
                        </small>
                      </span>
                      <strong>{formatMoney(Number(item.price) * item.quantity)}</strong>
                    </div>
                  ))}
                </div>
                <div className="arc-summary__row">
                  <span>Subtotal</span>
                  <strong>{formatMoney(cartTotal)}</strong>
                </div>
                <div className="arc-summary__row">
                  <span>Entrega</span>
                  <strong>{shippingLabel}</strong>
                </div>
                <div className="arc-summary__row">
                  <span>Envío</span>
                  <strong>Por confirmar</strong>
                </div>
                <div className="arc-summary__total">
                  <span>Total</span>
                  <strong>
                    {formatMoney(cartTotal)}
                    <RefTag />
                    <BsPrice usd={cartTotal} ceil />
                  </strong>
                </div>
                <RateNote className="arc-summary__rate" />
                <p className="arc-cart__note">
                  El costo de envío se coordina por WhatsApp según tu ciudad o zona.
                </p>
              </aside>
            </div>
          </form>
        </div>
      </main>
    </div>
  );
}
