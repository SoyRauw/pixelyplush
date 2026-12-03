import { useEffect, useMemo, useState } from "react";
import { Camera, Plus, Printer, Search, ShoppingBag, Trash2, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useSettings } from "../context/SettingsContext";
import { useRate } from "../context/RateContext";
import { getMainImage } from "../lib/images";
import { formatMoney } from "../lib/format";
import { printOrderReceipt } from "./adminHelpers";
import BarcodeScanner from "../components/admin/BarcodeScanner";

const PAYMENT_METHODS = [
  { value: "cash_usd", label: "Efectivo USD", currency: "usd" },
  { value: "cash_bs", label: "Efectivo Bs", currency: "bs" },
  { value: "pago_movil", label: "Pago Móvil", currency: "bs" },
  { value: "zelle", label: "Zelle", currency: "usd" },
  { value: "binance", label: "Binance", currency: "usd" },
  { value: "credit", label: "Crédito en tienda", currency: "usd" },
];

const paymentLabel = (method) =>
  PAYMENT_METHODS.find((item) => item.value === method)?.label || method;

const round4 = (value) => Math.round((Number(value) || 0) * 10000) / 10000;

export default function POS() {
  const { settings } = useSettings();
  const { rate, formatBs } = useRate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const [cart, setCart] = useState([]);
  const [customer, setCustomer] = useState({ name: "", phone: "" });
  const [customerCredit, setCustomerCredit] = useState(0);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [priceMode, setPriceMode] = useState("retail");
  const [discount, setDiscount] = useState(0);
  const [payments, setPayments] = useState([]);
  const [paymentDraft, setPaymentDraft] = useState({ method: "cash_usd", amount: "", amountBs: "", reference: "" });
  const [changeMode, setChangeMode] = useState("bs");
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

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return products;
    return products.filter((product) =>
      `${product.name} ${product.slug} ${product.sku || ""} ${product.barcode || ""}`.toLowerCase().includes(term)
    );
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
  const paidUsd = payments.reduce((sum, payment) => sum + Number(payment.amount_usd || 0), 0);
  const remaining = Math.max(0, round4(total - paidUsd));
  const changeUsd = Math.max(0, round4(paidUsd - total));
  const changeBs = rate > 0 ? Math.round(changeUsd * rate * 100) / 100 : 0;
  const creditUsed = payments.filter((payment) => payment.method === "credit").reduce((sum, payment) => sum + Number(payment.amount_usd || 0), 0);
  const availableCredit = Math.max(0, Number(customerCredit || 0) - creditUsed);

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

  const lookupCustomer = async () => {
    const phone = customer.phone.trim();
    if (phone.length < 7) {
      setCustomerCredit(0);
      return;
    }
    setCustomerLoading(true);
    const { data } = await supabase
      .from("customers")
      .select("id, name, phone, credit_balance")
      .eq("phone", phone)
      .maybeSingle();
    setCustomerLoading(false);
    if (data) {
      setCustomer((prev) => ({ ...prev, name: prev.name || data.name || "" }));
      setCustomerCredit(Number(data.credit_balance) || 0);
    } else {
      setCustomerCredit(0);
    }
  };

  const addPayment = () => {
    setError("");
    const method = PAYMENT_METHODS.find((item) => item.value === paymentDraft.method);
    if (!method) return;
    let amountUsd = 0;
    let amountBs = null;
    if (method.currency === "bs") {
      amountBs = Number(paymentDraft.amountBs);
      if (!Number.isFinite(amountBs) || amountBs <= 0) {
        setError("Escribe un monto en bolívares mayor a 0.");
        return;
      }
      if (!rate || rate <= 0) {
        setError("No hay tasa euro disponible para pagos en Bs.");
        return;
      }
      amountUsd = round4(amountBs / rate);
    } else {
      amountUsd = Number(paymentDraft.amount);
      if (!Number.isFinite(amountUsd) || amountUsd <= 0) {
        setError("Escribe un monto en dólares mayor a 0.");
        return;
      }
      if (paymentDraft.method === "credit" && amountUsd > availableCredit + 0.004) {
        setError(`El cliente solo tiene ${formatMoney(availableCredit)} de crédito disponible.`);
        return;
      }
    }
    setPayments((prev) => [
      ...prev,
      {
        method: paymentDraft.method,
        label: method.label,
        amount_usd: amountUsd,
        amount_bs: amountBs,
        reference: paymentDraft.reference.trim() || null,
      },
    ]);
    setPaymentDraft({ method: paymentDraft.method, amount: "", amountBs: "", reference: "" });
  };

  const removePayment = (index) => {
    setPayments((prev) => prev.filter((_, itemIndex) => itemIndex !== index));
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
    if (payments.length === 0) {
      setError("Agrega al menos un pago.");
      return;
    }
    if (paidUsd + 0.01 < total) {
      setError(`Faltan ${formatMoney(remaining)} para completar el pago.`);
      return;
    }
    if (changeUsd > 0 && changeMode === "credit" && !customer.phone.trim()) {
      setError("Para dejar el vuelto en crédito necesitas identificar al cliente.");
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
        change_mode: changeMode,
        payments: payments.map((payment) => ({
          method: payment.method,
          amount_usd: payment.amount_usd,
          amount_bs: payment.amount_bs,
          exchange_rate: rate || null,
          reference: payment.reference,
        })),
      },
      p_items: cart.map((item) => ({
        plushie_id: item.id,
        quantity: item.quantity,
        price_mode: priceMode,
      })),
      p_payment_method: payments.length > 1 ? "multiple" : payments[0].method,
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
      payments: data.payments || payments,
      change_usd: data.change_usd ?? changeUsd,
      change_bs: data.change_bs ?? changeBs,
      change_credit: data.change_credit ?? 0,
    };
    setCompleted(receipt);
    setCart([]);
    setCustomer({ name: "", phone: "" });
    setCustomerCredit(0);
    setDiscount(0);
    setPayments([]);
    setPaymentDraft({ method: "cash_usd", amount: "", amountBs: "", reference: "" });
    await load();
  };

  const selectedMethod = PAYMENT_METHODS.find((item) => item.value === paymentDraft.method) || PAYMENT_METHODS[0];

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Venta rápida</h1>
          <p>Ventas presenciales con pagos mixtos, crédito y descuento de stock.</p>
        </div>
      </div>

      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <div className="adm-pos">
        <div className="adm-pos__products">
          <div className="adm-card">
            <div className="adm-filters" style={{ marginBottom: 12 }}>
              <div style={{ position: "relative", flex: "1 1 260px" }}>
                <Search size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--adm-muted)" }} />
                <input className="adm-search" style={{ paddingLeft: 30, width: "100%" }} placeholder="Buscar producto, SKU o barcode..." value={search} onChange={(event) => setSearch(event.target.value)} />
              </div>
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setScannerOpen(true)}>
                <Camera size={13} /> Escanear
              </button>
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
              <div style={{ display: "flex", gap: 6 }}>
                <input className="adm-input" value={customer.phone} onChange={(event) => setCustomer((prev) => ({ ...prev, phone: event.target.value }))} placeholder="0414..." />
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={lookupCustomer} disabled={customerLoading}>
                  {customerLoading ? "..." : "Buscar"}
                </button>
              </div>
            </div>
          </div>
          {customerCredit > 0 && (
            <div className="adm-notice">
              Crédito disponible: <strong>{formatMoney(customerCredit)}</strong>
            </div>
          )}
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
              <label className="adm-label">Descuento USD</label>
              <input className="adm-input" type="number" min="0" step="0.01" value={discount} onChange={(event) => setDiscount(event.target.value)} />
            </div>
            <div className="adm-field">
              <label className="adm-label">Vuelto</label>
              <select className="adm-select" value={changeMode} onChange={(event) => setChangeMode(event.target.value)} disabled={changeUsd <= 0}>
                <option value="bs">En bolívares</option>
                <option value="credit">Crédito en tienda</option>
              </select>
            </div>
          </div>

          <div className="adm-payment-panel">
            <div className="adm-card__head" style={{ padding: 0 }}>
              <div className="adm-card__title">Pagos</div>
              <span className="adm-table__meta">{payments.length} método(s)</span>
            </div>
            {payments.map((payment, index) => (
              <div className="adm-order-line" key={`${payment.method}-${index}`}>
                <div>
                  <strong>{payment.label}</strong>
                  <div className="adm-table__meta">
                    {payment.amount_bs ? `${formatBs(payment.amount_bs)} · ` : ""}
                    {formatMoney(payment.amount_usd)}
                    {payment.reference ? ` · ${payment.reference}` : ""}
                  </div>
                </div>
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => removePayment(index)}>
                  <X size={12} />
                </button>
              </div>
            ))}
            <div className="adm-payment-add">
              <select className="adm-select" value={paymentDraft.method} onChange={(event) => setPaymentDraft((prev) => ({ ...prev, method: event.target.value, amount: "", amountBs: "", reference: "" }))}>
                {PAYMENT_METHODS.map((method) => (
                  <option key={method.value} value={method.value}>{method.label}</option>
                ))}
              </select>
              {selectedMethod.currency === "bs" ? (
                <input className="adm-input" type="number" min="0" step="0.01" placeholder="Monto en Bs" value={paymentDraft.amountBs} onChange={(event) => setPaymentDraft((prev) => ({ ...prev, amountBs: event.target.value }))} />
              ) : (
                <input className="adm-input" type="number" min="0" step="0.01" placeholder="Monto USD" value={paymentDraft.amount} onChange={(event) => setPaymentDraft((prev) => ({ ...prev, amount: event.target.value }))} />
              )}
              <input className="adm-input" placeholder="Referencia (opcional)" value={paymentDraft.reference} onChange={(event) => setPaymentDraft((prev) => ({ ...prev, reference: event.target.value }))} />
              <button type="button" className="adm-btn adm-btn--sm" onClick={addPayment}>
                <Plus size={12} /> Agregar
              </button>
            </div>
            {selectedMethod.value === "credit" && (
              <p className="adm-table__meta">Crédito disponible: {formatMoney(availableCredit)}</p>
            )}
            {rate > 0 && <p className="adm-table__meta">Tasa euro: {rate.toLocaleString("es-VE", { maximumFractionDigits: 2 })} Bs/$</p>}
          </div>

          <div className="adm-order-line"><span>Subtotal</span><strong>{formatMoney(subtotal)}</strong></div>
          {Number(discount) > 0 && <div className="adm-order-line"><span>Descuento</span><strong>−{formatMoney(discount)}</strong></div>}
          <div className="adm-total">
            <span>Total</span>
            <strong>
              {formatMoney(total)}
              {rate > 0 && <small>{formatBs(total * rate)}</small>}
            </strong>
          </div>
          <div className="adm-order-line"><span>Pagado</span><strong>{formatMoney(paidUsd)}</strong></div>
          {remaining > 0 ? (
            <div className="adm-order-line adm-negative"><span>Falta</span><strong>{formatMoney(remaining)}</strong></div>
          ) : changeUsd > 0 ? (
            <div className="adm-order-line adm-positive">
              <span>Vuelto</span>
              <strong>{changeMode === "credit" ? `${formatMoney(changeUsd)} a crédito` : formatBs(changeBs)}</strong>
            </div>
          ) : null}
          <button type="submit" className="adm-btn" disabled={submitting || cart.length === 0}>{submitting ? "Cobrando..." : "Cobrar y registrar venta"}</button>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => { setCart([]); setPayments([]); setDiscount(0); }} disabled={cart.length === 0}><Trash2 size={13} /> Vaciar</button>
        </form>
      </div>

      {scannerOpen && (
        <BarcodeScanner
          title="Escanear producto"
          onResult={(code) => setSearch(code)}
          onClose={() => setScannerOpen(false)}
        />
      )}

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
              <div className="adm-detail-grid" style={{ marginTop: 12 }}>
                {(completed.payments || []).map((payment, index) => (
                  <div key={`${payment.method}-${index}`} style={{ display: "contents" }}>
                    <span>{paymentLabel(payment.method)}</span>
                    <strong>{formatMoney(payment.amount_usd)}</strong>
                  </div>
                ))}
                {Number(completed.change_usd) > 0 && (
                  <>
                    <span>Vuelto</span>
                    <strong>{completed.change_credit > 0 ? `${formatMoney(completed.change_credit)} a crédito` : formatBs(completed.change_bs || 0)}</strong>
                  </>
                )}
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
