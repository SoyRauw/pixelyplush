import { useEffect, useMemo, useState } from "react";
import { Printer, Search, ShoppingBag, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useSettings } from "../context/SettingsContext";
import { useRate } from "../context/RateContext";
import { getMainImage } from "../lib/images";
import { formatMoney } from "../lib/format";
import { printOrderReceipt } from "./adminHelpers";

export default function POS() {
  const { settings } = useSettings();
  const { rate, formatBs } = useRate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState({ name: "", phone: "" });
  const [payment, setPayment] = useState(settings.payments?.[0] || "Efectivo");
  const [priceMode, setPriceMode] = useState("retail");
  const [discount, setDiscount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState(null);

  const load = async () => {
    setLoading(true);
    const [productResult, costResult] = await Promise.all([
      supabase
        .from("plushies")
        .select("*")
        .eq("active", true)
        .gt("stock", 0)
        .order("name"),
      supabase.from("product_costs").select("*"),
    ]);
    if (productResult.error) {
      setError("No se pudieron cargar los productos.");
    } else {
      const costs = new Map((costResult.data || []).map((row) => [row.plushie_id, row]));
      setProducts(
        (productResult.data || []).map((product) => {
          const cost = costs.get(product.id) || {};
          return {
            ...product,
            wholesale_price: cost.wholesale_price,
            min_wholesale_qty: cost.min_wholesale_qty || 0,
          };
        })
      );
    }
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (settings.payments?.length && !settings.payments.includes(payment)) {
      setPayment(settings.payments[0]);
    }
  }, [settings.payments, payment]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) => `${product.name} ${product.slug}`.toLowerCase().includes(term));
  }, [products, search]);

  const unitPrice = (item) => {
    const wholesale = Number(item.wholesale_price) || 0;
    const minQty = Math.max(1, Number(item.min_wholesale_qty) || 1);
    if (priceMode === "wholesale" && wholesale > 0 && item.quantity >= minQty) {
      return wholesale;
    }
    return Number(item.price) || 0;
  };

  const lineTotal = (item) => unitPrice(item) * item.quantity;
  const subtotal = cart.reduce((sum, item) => sum + lineTotal(item), 0);
  const total = Math.max(0, subtotal - Number(discount || 0));

  const add = (product) => {
    setCart((prev) => {
      const existing = prev.find((item) => item.id === product.id);
      if (existing) {
        if (existing.quantity >= product.stock) return prev;
        return prev.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, quantity: 1 }];
    });
  };

  const changeQty = (id, delta) => {
    setCart((prev) => prev
      .map((item) => item.id === id ? { ...item, quantity: Math.min(item.stock, Math.max(0, item.quantity + delta)) } : item)
      .filter((item) => item.quantity > 0));
  };

  const handleSale = async (event) => {
    event.preventDefault();
    setError("");
    if (cart.length === 0) {
      setError("Agrega al menos un producto.");
      return;
    }
    if (!customer.name.trim() || !customer.phone.trim()) {
      setError("El nombre y WhatsApp del cliente son obligatorios.");
      return;
    }
    setSubmitting(true);
    const clientRequestId = crypto.randomUUID();
    const { data, error: rpcError } = await supabase.rpc("create_pos_sale", {
      p_customer: {
        name: customer.name.trim(),
        phone: customer.phone.trim(),
        accepts_marketing: false,
        exchange_rate: rate || null,
      },
      p_items: cart.map((item) => ({
        plushie_id: item.id,
        quantity: item.quantity,
        price_mode: priceMode,
      })),
      p_payment_method: payment,
      p_discount: Number(discount) || 0,
      p_client_request_id: clientRequestId,
    });
    setSubmitting(false);
    if (rpcError) {
      setError(rpcError.message || "No se pudo registrar la venta.");
      return;
    }
    const receipt = {
      ...data,
      customer_name: customer.name.trim(),
      customer_phone: customer.phone.trim(),
      created_at: new Date().toISOString(),
      order_items: cart.map((item) => ({
        name: item.name,
        quantity: item.quantity,
        unit_price: unitPrice(item),
        line_total: lineTotal(item),
      })),
      subtotal,
      total,
      total_bs: data.total_bs,
      exchange_rate: data.exchange_rate,
    };
    setCompleted(receipt);
    setCart([]);
    setCustomer({ name: "", phone: "" });
    setDiscount(0);
    await load();
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Venta rápida</h1>
          <p>Para ventas presenciales, ferias o entregas coordinadas. Descuenta stock al cobrar.</p>
        </div>
      </div>

      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <div className="adm-pos">
        <div className="adm-pos__products">
          <div className="adm-card">
            <div className="adm-filters" style={{ marginBottom: 12 }}>
              <div style={{ position: "relative", flex: "1 1 260px" }}>
                <Search size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--adm-muted)" }} />
                <input className="adm-search" style={{ paddingLeft: 30, width: "100%" }} placeholder="Buscar producto..." value={search} onChange={(event) => setSearch(event.target.value)} />
              </div>
              <span className="adm-table__meta">{filtered.length} disponibles</span>
            </div>
            {loading ? <div className="adm-skeleton" /> : filtered.length === 0 ? (
              <div className="adm-empty"><p>No hay productos con stock.</p></div>
            ) : (
              <div className="adm-pos__grid">
                {filtered.map((product) => (
                  <button type="button" className="adm-pos__product" key={product.id} onClick={() => add(product)}>
                    <img src={getMainImage(product)} alt="" />
                    <strong>{product.name} {product.size_cm ? `${product.size_cm}cm` : ""}</strong>
                    <span>{formatMoney(product.price)} · {product.stock} uds</span>
                    {Number(product.wholesale_price) > 0 && (
                      <small className="adm-pos__wholesale">
                        Mayor {formatMoney(product.wholesale_price)}
                        {Number(product.min_wholesale_qty) > 0 ? ` desde ${product.min_wholesale_qty}` : ""}
                      </small>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <form className="adm-pos__cart" onSubmit={handleSale}>
          <h2>Venta actual</h2>
          <div className="adm-price-mode" role="group" aria-label="Modo de precio">
            <button type="button" className={priceMode === "retail" ? "is-active" : ""} onClick={() => setPriceMode("retail")}>
              Detal
            </button>
            <button type="button" className={priceMode === "wholesale" ? "is-active" : ""} onClick={() => setPriceMode("wholesale")}>
              Mayor
            </button>
            <span>
              {priceMode === "wholesale"
                ? "Se aplica desde la cantidad mínima de cada producto."
                : "Precio de venta al detal."}
            </span>
          </div>
          <div className="adm-form__row">
            <div className="adm-field">
              <label className="adm-label">Cliente *</label>
              <input className="adm-input" value={customer.name} onChange={(event) => setCustomer((prev) => ({ ...prev, name: event.target.value }))} placeholder="Nombre" />
            </div>
            <div className="adm-field">
              <label className="adm-label">WhatsApp *</label>
              <input className="adm-input" value={customer.phone} onChange={(event) => setCustomer((prev) => ({ ...prev, phone: event.target.value }))} placeholder="0414..." />
            </div>
          </div>
          <div className="adm-pos__items">
            {cart.length === 0 ? (
              <div className="adm-empty" style={{ padding: 16 }}><ShoppingBag size={20} style={{ margin: "0 auto 6px" }} /><p style={{ fontSize: 12 }}>Agrega productos para cobrar.</p></div>
            ) : cart.map((item) => (
              <div className="adm-pos__item" key={item.id}>
                <div>
                  <strong>{item.name}</strong>
                  <div className="adm-table__meta">
                    {formatMoney(unitPrice(item))} c/u
                    {priceMode === "wholesale" && Number(item.wholesale_price) > 0 && item.quantity < Math.max(1, Number(item.min_wholesale_qty) || 1)
                      ? ` · mayor desde ${item.min_wholesale_qty}`
                      : ""}
                  </div>
                  {priceMode === "wholesale" && Number(item.wholesale_price) > 0 && item.quantity >= Math.max(1, Number(item.min_wholesale_qty) || 1) && (
                    <span className="adm-badge adm-badge--green">Mayor</span>
                  )}
                  <div className="adm-pos__qty" style={{ marginTop: 5 }}>
                    <button type="button" onClick={() => changeQty(item.id, -1)}>−</button>
                    <span>{item.quantity}</span>
                    <button type="button" onClick={() => changeQty(item.id, 1)}>+</button>
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div className="adm-money">{formatMoney(lineTotal(item))}</div>
                  <button type="button" className="adm-pos__remove" onClick={() => setCart((prev) => prev.filter((i) => i.id !== item.id))}>Quitar</button>
                </div>
              </div>
            ))}
          </div>
          <div className="adm-form__row">
            <div className="adm-field">
              <label className="adm-label">Pago</label>
              <select className="adm-select" value={payment} onChange={(event) => setPayment(event.target.value)}>
                {(settings.payments?.length ? settings.payments : ["Efectivo"]).map((method) => <option key={method} value={method}>{method}</option>)}
              </select>
            </div>
            <div className="adm-field">
              <label className="adm-label">Descuento USD</label>
              <input className="adm-input" type="number" min="0" step="0.01" value={discount} onChange={(event) => setDiscount(event.target.value)} />
            </div>
          </div>
          <div className="adm-order-line"><span>Subtotal</span><strong>{formatMoney(subtotal)}</strong></div>
          <div className="adm-total">
            <span>Total</span>
            <strong>
              {formatMoney(total)}
              {rate > 0 && <small>{formatBs(total * rate)}</small>}
            </strong>
          </div>
          <button type="submit" className="adm-btn" disabled={submitting || cart.length === 0}>{submitting ? "Cobrando..." : "Cobrar y registrar venta"}</button>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setCart([])} disabled={cart.length === 0}><Trash2 size={13} /> Vaciar</button>
        </form>
      </div>

      {completed && (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" aria-label="Venta completada">
          <div className="adm-modal">
            <div className="adm-modal__head">
              <h3>Venta registrada</h3>
              <button type="button" className="adm-icon-btn" onClick={() => setCompleted(null)} aria-label="Cerrar"><X size={15} /></button>
            </div>
            <div className="adm-modal__body" style={{ textAlign: "center" }}>
              <div className="adm-table__meta">Código</div>
              <div style={{ fontFamily: "Baloo 2, sans-serif", fontSize: 28, fontWeight: 700, color: "var(--adm-accent)" }}>{completed.code}</div>
              <div className="adm-total">
                <span>Total cobrado</span>
                <strong>
                  {formatMoney(completed.total)}
                  {completed.total_bs ? <small>{formatBs(completed.total_bs)}</small> : null}
                </strong>
              </div>
              <p className="adm-table__meta">
                {priceMode === "wholesale" ? "Venta al mayor. " : "Venta al detal. "}
                Stock descontado y venta registrada como entregada/pagada.
              </p>
            </div>
            <div className="adm-modal__foot">
              <button type="button" className="adm-btn adm-btn--ghost" onClick={() => printOrderReceipt(completed, settings)}><Printer size={13} /> Imprimir recibo</button>
              <button type="button" className="adm-btn" onClick={() => setCompleted(null)}>Listo</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
