import { useEffect, useMemo, useState } from "react";
import { MessageCircle, Printer, Search, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useSettings } from "../context/SettingsContext";
import { formatDate, formatMoney } from "../lib/format";
import { formatBs, formatRate } from "../lib/rate";
import AdminConfirm from "./AdminConfirm";
import {
  orderStatus,
  orderWhatsAppUrl,
  paymentStatus,
  printOrderReceipt,
} from "./adminHelpers";

const TABS = [
  ["all", "Todos"],
  ["pending", "Pendientes"],
  ["confirmed", "Confirmados"],
  ["shipped", "Enviados"],
  ["delivered", "Entregados"],
  ["cancelled", "Cancelados"],
];

const PAYMENT_METHOD_LABELS = {
  cash_usd: "Efectivo USD",
  cash_bs: "Efectivo Bs",
  pago_movil: "Pago Móvil",
  zelle: "Zelle",
  binance: "Binance",
  credit: "Crédito",
  multiple: "Pago mixto",
};

export default function Orders() {
  const { settings } = useSettings();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmAction, setConfirmAction] = useState(null);

  const load = async () => {
    setLoading(true);
    const { data, error: fetchError } = await supabase
      .from("orders")
      .select("*, order_items(*), order_events(*), order_payments(*)")
      .order("created_at", { ascending: false })
      .limit(300);
    if (fetchError) setError("No se pudieron cargar los pedidos.");
    else setOrders(data || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== "all" && order.status !== filter) return false;
      if (!term) return true;
      return `${order.code} ${order.customer_name} ${order.customer_phone}`.toLowerCase().includes(term);
    });
  }, [orders, filter, search]);

  const counts = useMemo(() => {
    const map = { all: orders.length };
    TABS.slice(1).forEach(([key]) => {
      map[key] = orders.filter((order) => order.status === key).length;
    });
    return map;
  }, [orders]);

  const runAction = async (fn, successMessage) => {
    setBusy(true);
    setError("");
    setMessage("");
    const result = await fn();
    setBusy(false);
    if (result?.error) {
      setError(result.error.message || "No se pudo completar la acción.");
      return;
    }
    setMessage(successMessage);
    setConfirmAction(null);
    await load();
    if (selected) setSelected(null);
  };

  const handleStatus = (order, status, label) => {
    setConfirmAction({
      title: label,
      message: `El pedido ${order.code} pasará a estado "${label}".`,
      confirmText: label,
      action: () =>
        runAction(
          () => supabase.rpc("update_order_status", { p_order_id: order.id, p_status: status, p_note: label }),
          `Pedido ${order.code} actualizado.`
        ),
    });
  };

  const handlePaid = (order) => {
    setConfirmAction({
      title: "Marcar como pagado",
      message: `Confirma que recibiste el pago del pedido ${order.code} (${formatMoney(order.total)}).`,
      confirmText: "Sí, marcar pagado",
      action: () =>
        runAction(
          () => supabase.rpc("mark_order_paid", { p_order_id: order.id }),
          `Pago del pedido ${order.code} confirmado.`
        ),
    });
  };

  const handleCancel = (order) => {
    setConfirmAction({
      title: "Cancelar pedido",
      message: `Se cancelará el pedido ${order.code} y se devolverán sus unidades al stock. Esta acción no se puede deshacer.`,
      confirmText: "Cancelar pedido",
      danger: true,
      action: () =>
        runAction(
          () => supabase.rpc("cancel_order", { p_order_id: order.id, p_note: "Cancelado desde el panel" }),
          `Pedido ${order.code} cancelado y stock restaurado.`
        ),
    });
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Pedidos</h1>
          <p>Confirma pagos, marca envíos y cancela con reposición automática de stock.</p>
        </div>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={load} disabled={loading}>
          Actualizar
        </button>
      </div>

      {message && <div className="adm-notice adm-notice--success">{message}</div>}
      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <div className="adm-card adm-card--flush">
        <div style={{ padding: 16 }}>
          <div className="adm-tabs">
            {TABS.map(([key, label]) => (
              <button
                type="button"
                key={key}
                className={`adm-tab${filter === key ? " is-active" : ""}`}
                onClick={() => setFilter(key)}
              >
                {label} <span style={{ opacity: 0.6 }}>({counts[key] || 0})</span>
              </button>
            ))}
          </div>
          <div className="adm-filters" style={{ marginTop: 12, marginBottom: 0 }}>
            <div style={{ position: "relative", flex: "1 1 260px" }}>
              <Search size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--adm-muted)" }} />
              <input
                className="adm-search"
                style={{ paddingLeft: 30, width: "100%" }}
                placeholder="Buscar por código, cliente o teléfono..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <span className="adm-table__meta">{filtered.length} pedidos</span>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 16 }}><div className="adm-skeleton" /></div>
        ) : filtered.length === 0 ? (
          <div className="adm-empty">
            <h3>No hay pedidos en esta vista</h3>
            <p>Cuando entre un pedido desde la tienda aparecerá aquí.</p>
          </div>
        ) : (
          <div className="adm-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Fecha</th>
                  <th>Cliente</th>
                  <th>Total</th>
                  <th>Pago</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((order) => (
                  <tr key={order.id}>
                    <td style={{ fontWeight: 700 }}>{order.code}</td>
                    <td className="adm-table__meta">{formatDate(order.created_at)}</td>
                    <td>
                      <div className="adm-table__name">{order.customer_name}</div>
                      <div className="adm-table__meta">{order.customer_phone}</div>
                    </td>
                    <td className="adm-money">
                      {formatMoney(order.total)}
                      {order.total_bs ? <div className="adm-table__meta">{formatBs(order.total_bs)}</div> : null}
                    </td>
                    <td><span className={`adm-badge ${paymentStatus(order.payment_status).className}`}>{paymentStatus(order.payment_status).label}</span></td>
                    <td><span className={`adm-badge ${orderStatus(order.status).className}`}>{orderStatus(order.status).label}</span></td>
                    <td>
                      <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setSelected(order)}>
                        Ver
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selected && (
        <>
          <div className="adm-drawer-overlay" onClick={() => setSelected(null)} aria-hidden="true" />
          <aside className="adm-drawer" role="dialog" aria-modal="true" aria-label={`Pedido ${selected.code}`}>
            <div className="adm-drawer__head">
              <div>
                <div className="adm-table__meta">Pedido</div>
                <h2>{selected.code}</h2>
                <div className="adm-table__meta">{formatDate(selected.created_at)} · {selected.source.toUpperCase()}</div>
              </div>
              <button type="button" className="adm-icon-btn" onClick={() => setSelected(null)} aria-label="Cerrar">
                <X size={16} />
              </button>
            </div>
            <div className="adm-drawer__body">
              <div className="adm-card">
                <div className="adm-card__head">
                  <div className="adm-card__title">Cliente</div>
                  <span className={`adm-badge ${orderStatus(selected.status).className}`}>{orderStatus(selected.status).label}</span>
                </div>
                <div style={{ display: "grid", gap: 5, fontSize: 13 }}>
                  <div><strong>{selected.customer_name}</strong></div>
                  <div>WhatsApp: {selected.customer_phone}</div>
                  {selected.customer_email && <div>Correo: {selected.customer_email}</div>}
                  {selected.customer_cedula && <div>Cédula: {selected.customer_cedula}</div>}
                  <div>Pago: {PAYMENT_METHOD_LABELS[selected.payment_method] || selected.payment_method || "Por confirmar"} · {paymentStatus(selected.payment_status).label}</div>
                  {selected.shipping_method && <div>Entrega: {selected.shipping_method} {selected.shipping_agency ? `· ${selected.shipping_agency}` : ""}</div>}
                  {selected.shipping_address && <div>Dirección: {selected.shipping_address}, {selected.city}</div>}
                  {selected.notes && <div>Notas: {selected.notes}</div>}
                </div>
                <div className="adm-actions" style={{ marginTop: 12 }}>
                  {String(selected.customer_phone || "").replace(/\D/g, "").length >= 7 && (
                    <a
                      href={orderWhatsAppUrl(selected, settings)}
                      target="_blank"
                      rel="noreferrer"
                      className="adm-btn adm-btn--soft adm-btn--sm"
                    >
                      <MessageCircle size={13} /> WhatsApp
                    </a>
                  )}
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => printOrderReceipt(selected, settings)}>
                    <Printer size={13} /> Recibo
                  </button>
                </div>
              </div>

              <div className="adm-card">
                <div className="adm-card__title" style={{ marginBottom: 8 }}>Productos</div>
                {(selected.order_items || []).map((item) => (
                  <div className="adm-order-line" key={item.id}>
                    <span>{item.quantity}x {item.name}</span>
                    <strong>{formatMoney(item.line_total)}</strong>
                  </div>
                ))}
                <div className="adm-order-line"><span>Subtotal</span><strong>{formatMoney(selected.subtotal)}</strong></div>
                <div className="adm-order-line"><span>Envío</span><strong>{Number(selected.shipping_cost) > 0 ? formatMoney(selected.shipping_cost) : "Por confirmar"}</strong></div>
                {Number(selected.discount) > 0 && (
                  <div className="adm-order-line"><span>Descuento</span><strong>−{formatMoney(selected.discount)}</strong></div>
                )}
                <div className="adm-total">
                  <span>Total</span>
                  <strong>
                    {formatMoney(selected.total)}
                    {selected.total_bs ? <small>{formatBs(selected.total_bs)}</small> : null}
                  </strong>
                </div>
                {selected.exchange_rate ? (
                  <p className="adm-table__meta">Tasa euro: {formatRate(selected.exchange_rate)} Bs/$</p>
                ) : null}
                {(selected.order_payments || []).length > 0 && (
                  <div style={{ marginTop: 10 }}>
                    <div className="adm-table__meta" style={{ marginBottom: 4 }}>Pagos</div>
                    {selected.order_payments.map((payment) => (
                      <div className="adm-order-line" key={payment.id}>
                        <span>
                          {PAYMENT_METHOD_LABELS[payment.method] || payment.method}
                          {payment.reference ? ` · ${payment.reference}` : ""}
                        </span>
                        <strong>{formatMoney(payment.amount_usd)}</strong>
                      </div>
                    ))}
                    {Number(selected.change_usd) > 0 && (
                      <div className="adm-order-line">
                        <span>Vuelto</span>
                        <strong>
                          {Number(selected.change_credit) > 0
                            ? `${formatMoney(selected.change_credit)} a crédito`
                            : formatBs(selected.change_bs || 0)}
                        </strong>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="adm-card">
                <div className="adm-card__title" style={{ marginBottom: 8 }}>Historial</div>
                <div className="adm-timeline">
                  {(selected.order_events || []).slice().sort((a, b) => new Date(b.created_at) - new Date(a.created_at)).map((event) => (
                    <div className="adm-timeline__item" key={event.id}>
                      <span className="adm-timeline__dot" />
                      <div>
                        <strong>{event.status || "Nota"}</strong> · {formatDate(event.created_at)}
                        {event.note && <div>{event.note}</div>}
                      </div>
                    </div>
                  ))}
                  {(!selected.order_events || selected.order_events.length === 0) && (
                    <div className="adm-table__meta">Sin eventos registrados.</div>
                  )}
                </div>
              </div>
            </div>
            <div className="adm-drawer__foot">
              {selected.payment_status !== "paid" && selected.status !== "cancelled" && (
                <button type="button" className="adm-btn adm-btn--soft" onClick={() => handlePaid(selected)}>
                  Marcar pagado
                </button>
              )}
              {selected.status === "pending" && (
                <button type="button" className="adm-btn" onClick={() => handleStatus(selected, "confirmed", "Confirmar pedido")}>
                  Confirmar
                </button>
              )}
              {["pending", "confirmed"].includes(selected.status) && (
                <button type="button" className="adm-btn" onClick={() => handleStatus(selected, "shipped", "Marcar enviado")}>
                  Marcar enviado
                </button>
              )}
              {selected.status === "shipped" && (
                <button type="button" className="adm-btn" onClick={() => handleStatus(selected, "delivered", "Marcar entregado")}>
                  Marcar entregado
                </button>
              )}
              {!["cancelled", "delivered", "shipped"].includes(selected.status) && (
                <button type="button" className="adm-btn adm-btn--danger" onClick={() => handleCancel(selected)}>
                  Cancelar
                </button>
              )}
            </div>
          </aside>
        </>
      )}

      <AdminConfirm
        open={Boolean(confirmAction)}
        title={confirmAction?.title}
        message={confirmAction?.message}
        confirmText={confirmAction?.confirmText}
        danger={confirmAction?.danger}
        loading={busy}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => confirmAction?.action?.()}
      />
    </>
  );
}
