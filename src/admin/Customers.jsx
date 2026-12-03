import { useEffect, useMemo, useState } from "react";
import { Edit2, MessageCircle, Search, ShoppingBag, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { buildWhatsAppUrl, formatDate, formatMoney } from "../lib/format";
import { orderStatus, paymentStatus } from "./adminHelpers";

export default function Customers() {
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailOrders, setDetailOrders] = useState([]);
  const [creditMovements, setCreditMovements] = useState([]);
  const [detailLoading, setDetailLoading] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({ name: "", phone: "", email: "", cedula: "", notes: "" });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    const [customerResult, orderResult] = await Promise.all([
      supabase.from("customers").select("*").order("created_at", { ascending: false }).limit(1000),
      supabase.from("orders").select("id, customer_id, code, total, status, payment_status, created_at").order("created_at", { ascending: false }).limit(2000),
    ]);
    if (customerResult.error) setError("No se pudieron cargar los clientes.");
    else setCustomers(customerResult.data || []);
    setOrders(orderResult.data || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const orderStats = useMemo(() => {
    const map = new Map();
    orders.forEach((order) => {
      if (!order.customer_id || order.status === "cancelled") return;
      const current = map.get(order.customer_id) || { count: 0, total: 0, last: null };
      current.count += 1;
      current.total += Number(order.total || 0);
      if (!current.last || new Date(order.created_at) > new Date(current.last)) current.last = order.created_at;
      map.set(order.customer_id, current);
    });
    return map;
  }, [orders]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return customers;
    return customers.filter((customer) =>
      `${customer.name} ${customer.phone} ${customer.email || ""} ${customer.cedula || ""}`.toLowerCase().includes(term)
    );
  }, [customers, search]);

  const openDetail = async (customer) => {
    setDetail(customer);
    setDetailLoading(true);
    const [ordersResult, creditResult] = await Promise.all([
      supabase.from("orders").select("id, code, total, status, payment_status, created_at").eq("customer_id", customer.id).order("created_at", { ascending: false }),
      supabase.from("customer_credit_movements").select("*").eq("customer_id", customer.id).order("created_at", { ascending: false }).limit(50),
    ]);
    setDetailOrders(ordersResult.data || []);
    setCreditMovements(creditResult.data || []);
    setDetailLoading(false);
  };

  const openEdit = (customer) => {
    setEditing(customer);
    setForm({
      name: customer.name || "",
      phone: customer.phone || "",
      email: customer.email || "",
      cedula: customer.cedula || "",
      notes: customer.notes || "",
    });
    setError("");
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.phone.trim()) {
      setError("Nombre y WhatsApp son obligatorios.");
      return;
    }
    setSaving(true);
    setError("");
    const payload = {
      name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim() || null,
      cedula: form.cedula.trim() || null,
      notes: form.notes.trim() || null,
    };
    const { error: updateError } = await supabase.from("customers").update(payload).eq("id", editing.id);
    setSaving(false);
    if (updateError) {
      setError(updateError.code === "23505" ? "Ese WhatsApp ya está registrado." : "No se pudo guardar el cliente.");
      return;
    }
    setEditing(null);
    setDetail((prev) => (prev ? { ...prev, ...payload } : prev));
    await load();
  };

  const detailStats = useMemo(() => {
    const valid = detailOrders.filter((order) => order.status !== "cancelled");
    return {
      count: valid.length,
      total: valid.reduce((sum, order) => sum + Number(order.total || 0), 0),
      last: valid[0]?.created_at || null,
    };
  }, [detailOrders]);

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Clientes</h1>
          <p>Contactos, historial de compras, notas y saldo a favor.</p>
        </div>
        <span className="adm-badge adm-badge--purple">{customers.length} registrados</span>
      </div>

      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <div className="adm-card adm-card--flush">
        <div style={{ padding: 16 }}>
          <div className="adm-filters" style={{ marginBottom: 0 }}>
            <div style={{ position: "relative", flex: "1 1 260px" }}>
              <Search size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--adm-muted)" }} />
              <input
                className="adm-search"
                style={{ paddingLeft: 30, width: "100%" }}
                placeholder="Buscar por nombre, teléfono, cédula o correo..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <span className="adm-table__meta">{filtered.length} resultados</span>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 16 }}><div className="adm-skeleton" /></div>
        ) : filtered.length === 0 ? (
          <div className="adm-empty"><h3>Sin clientes</h3><p>Los clientes se crean al confirmar un pedido.</p></div>
        ) : (
          <div className="adm-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>WhatsApp</th>
                  <th>Cédula</th>
                  <th>Compras</th>
                  <th>Total gastado</th>
                  <th>Última compra</th>
                  <th>Marketing</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((customer) => {
                  const stats = orderStats.get(customer.id);
                  return (
                    <tr key={customer.id}>
                      <td>
                        <button type="button" className="adm-link-button" onClick={() => openDetail(customer)}>
                          {customer.name}
                        </button>
                        <div className="adm-table__meta">{customer.email || "Sin correo"}</div>
                      </td>
                      <td>{customer.phone}</td>
                      <td className="adm-table__meta">{customer.cedula || "—"}</td>
                      <td>{stats?.count || 0}</td>
                      <td className="adm-money">{formatMoney(stats?.total || 0)}</td>
                      <td className="adm-table__meta">{stats?.last ? formatDate(stats.last) : "—"}</td>
                      <td>
                        <span className={`adm-badge ${customer.accepts_marketing ? "adm-badge--green" : ""}`}>
                          {customer.accepts_marketing ? "Sí" : "No"}
                        </span>
                      </td>
                      <td>
                        <div className="adm-table__actions">
                          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openDetail(customer)}>
                            <ShoppingBag size={12} /> Ver
                          </button>
                          <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openEdit(customer)}>
                            <Edit2 size={12} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {detail && (
        <>
          <div className="adm-drawer-overlay" onClick={() => setDetail(null)} aria-hidden="true" />
          <aside className="adm-drawer" role="dialog" aria-modal="true" aria-label={`Cliente ${detail.name}`}>
            <div className="adm-drawer__head">
              <div>
                <div className="adm-table__meta">Ficha del cliente</div>
                <h2>{detail.name}</h2>
              </div>
              <button type="button" className="adm-icon-btn" onClick={() => setDetail(null)} aria-label="Cerrar">
                <X size={16} />
              </button>
            </div>
            <div className="adm-drawer__body">
              <div className="adm-card">
                <div className="adm-card__head">
                  <div className="adm-card__title">Resumen</div>
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openEdit(detail)}>
                    <Edit2 size={12} /> Editar
                  </button>
                </div>
                <div className="adm-customer-kpis">
                  <div><span>Total gastado</span><strong>{formatMoney(detailStats.total)}</strong></div>
                  <div><span>Compras</span><strong>{detailStats.count}</strong></div>
                  <div><span>Última compra</span><strong>{detailStats.last ? formatDate(detailStats.last) : "—"}</strong></div>
                  <div><span>Saldo a favor</span><strong>{formatMoney(detail.credit_balance || 0)}</strong></div>
                </div>
                <div className="adm-detail-grid" style={{ marginTop: 12 }}>
                  <span>WhatsApp</span><strong>{detail.phone}</strong>
                  <span>Correo</span><strong>{detail.email || "—"}</strong>
                  <span>Cédula</span><strong>{detail.cedula || "—"}</strong>
                  <span>Notas</span><strong>{detail.notes || "Sin notas"}</strong>
                </div>
                <div className="adm-actions" style={{ marginTop: 12 }}>
                  <a
                    className="adm-btn adm-btn--soft adm-btn--sm"
                    href={buildWhatsAppUrl(detail.phone, `¡Hola ${detail.name}! Te escribimos de Pixel & Plush.`)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle size={13} /> WhatsApp
                  </a>
                </div>
              </div>

              <div className="adm-card">
                <div className="adm-card__title" style={{ marginBottom: 8 }}>Historial de compras</div>
                {detailLoading ? <div className="adm-skeleton" /> : detailOrders.length === 0 ? (
                  <div className="adm-empty"><p>Sin compras registradas.</p></div>
                ) : (
                  detailOrders.map((order) => (
                    <div className="adm-order-line" key={order.id}>
                      <div>
                        <strong>{order.code}</strong>
                        <div className="adm-table__meta">
                          {formatDate(order.created_at)} · {orderStatus(order.status).label} · {paymentStatus(order.payment_status).label}
                        </div>
                      </div>
                      <strong>{formatMoney(order.total)}</strong>
                    </div>
                  ))
                )}
              </div>

              <div className="adm-card">
                <div className="adm-card__title" style={{ marginBottom: 8 }}>Movimientos de crédito</div>
                {creditMovements.length === 0 ? (
                  <div className="adm-empty"><p>Sin movimientos de crédito.</p></div>
                ) : (
                  creditMovements.map((movement) => (
                    <div className="adm-order-line" key={movement.id}>
                      <div>
                        <strong>{movement.reason || "Movimiento"}</strong>
                        <div className="adm-table__meta">{formatDate(movement.created_at)}</div>
                      </div>
                      <span className={`adm-badge ${movement.amount > 0 ? "adm-badge--green" : "adm-badge--amber"}`}>
                        {movement.amount > 0 ? "+" : ""}{formatMoney(movement.amount)}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>
        </>
      )}

      {editing && (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" aria-label="Editar cliente">
          <form className="adm-modal" onSubmit={handleSave}>
            <div className="adm-modal__head">
              <h3>Editar cliente</h3>
              <button type="button" className="adm-icon-btn" onClick={() => setEditing(null)} aria-label="Cerrar">
                <X size={15} />
              </button>
            </div>
            <div className="adm-modal__body">
              <div className="adm-form">
                <div className="adm-form__row">
                  <div className="adm-field">
                    <label className="adm-label">Nombre *</label>
                    <input className="adm-input" value={form.name} onChange={(event) => setForm((prev) => ({ ...prev, name: event.target.value }))} />
                  </div>
                  <div className="adm-field">
                    <label className="adm-label">WhatsApp *</label>
                    <input className="adm-input" value={form.phone} onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value }))} />
                  </div>
                </div>
                <div className="adm-form__row">
                  <div className="adm-field">
                    <label className="adm-label">Correo</label>
                    <input className="adm-input" type="email" value={form.email} onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))} />
                  </div>
                  <div className="adm-field">
                    <label className="adm-label">Cédula</label>
                    <input className="adm-input" value={form.cedula} onChange={(event) => setForm((prev) => ({ ...prev, cedula: event.target.value }))} />
                  </div>
                </div>
                <div className="adm-field">
                  <label className="adm-label">Notas</label>
                  <textarea className="adm-textarea" value={form.notes} onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))} />
                </div>
                {error && <div className="adm-notice adm-notice--error">{error}</div>}
              </div>
            </div>
            <div className="adm-modal__foot">
              <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setEditing(null)}>Cancelar</button>
              <button type="submit" className="adm-btn" disabled={saving}>{saving ? "Guardando..." : "Guardar cliente"}</button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
