import { useEffect, useMemo, useState } from "react";
import { Check, History, Search, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { getMainImage } from "../lib/images";
import { formatDate, formatMoney } from "../lib/format";

const REASONS = [
  ["restock", "Reposición"],
  ["adjustment", "Ajuste manual"],
  ["return", "Devolución"],
  ["sale", "Venta"],
  ["cancellation", "Cancelación"],
  ["initial", "Stock inicial"],
];

const reasonLabel = (reason) => REASONS.find(([value]) => value === reason)?.[1] || reason;

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [adjust, setAdjust] = useState(null);
  const [amount, setAmount] = useState(1);
  const [reason, setReason] = useState("restock");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [history, setHistory] = useState(null);
  const [historyRows, setHistoryRows] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [movementDetail, setMovementDetail] = useState(null);
  const [stockDrafts, setStockDrafts] = useState({});
  const [savingStock, setSavingStock] = useState(null);

  const load = async () => {
    setLoading(true);
    const { data, error: fetchError } = await supabase
      .from("plushies")
      .select("*")
      .order("name", { ascending: true });
    if (fetchError) setError("No se pudo cargar el inventario.");
    else setProducts(data || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      if (filter === "low" && Number(product.stock) > Number(product.low_stock_threshold || 2)) return false;
      if (filter === "out" && Number(product.stock) > 0) return false;
      if (!term) return true;
      return `${product.name} ${product.sku || ""} ${product.barcode || ""}`.toLowerCase().includes(term);
    });
  }, [products, search, filter]);

  const saveQuickStock = async (product) => {
    const next = Number(stockDrafts[product.id]);
    if (!Number.isFinite(next) || next < 0) {
      setError("El stock debe ser un número mayor o igual a 0.");
      return;
    }
    const delta = next - Number(product.stock || 0);
    if (delta === 0) return;
    setSavingStock(product.id);
    const { data, error: stockError } = await supabase.rpc("adjust_stock", {
      p_plushie_id: product.id,
      p_delta: delta,
      p_reason: delta > 0 ? "restock" : "adjustment",
      p_note: "Edición en línea desde inventario",
    });
    setSavingStock(null);
    if (stockError) {
      setError(stockError.message || "No se pudo actualizar el stock.");
      return;
    }
    setProducts((prev) => prev.map((item) => item.id === product.id ? { ...item, stock: data } : item));
    setStockDrafts((prev) => {
      const nextDrafts = { ...prev };
      delete nextDrafts[product.id];
      return nextDrafts;
    });
    setMessage(`Stock de ${product.name} actualizado a ${data}.`);
  };

  const openAdjust = (product, direction = 1) => {
    setAdjust(product);
    setAmount(direction > 0 ? 1 : -1);
    setReason(direction > 0 ? "restock" : "adjustment");
    setNote("");
    setError("");
    setMessage("");
  };

  const handleAdjust = async (event) => {
    event.preventDefault();
    if (!adjust) return;
    const delta = Number(amount);
    if (!delta) {
      setError("El ajuste no puede ser 0.");
      return;
    }
    if (reason === "restock" && delta < 0) {
      setError("Una reposición debe sumar unidades.");
      return;
    }
    setSaving(true);
    setError("");
    const { data, error: rpcError } = await supabase.rpc("adjust_stock", {
      p_plushie_id: adjust.id,
      p_delta: delta,
      p_reason: reason,
      p_note: note.trim() || null,
    });
    setSaving(false);
    if (rpcError) {
      setError(rpcError.message || "No se pudo ajustar el stock.");
      return;
    }
    setMessage(`Stock de ${adjust.name} actualizado a ${data}.`);
    setAdjust(null);
    await load();
  };

  const openHistory = async (product) => {
    setHistory(product);
    setMovementDetail(null);
    setHistoryLoading(true);
    const { data } = await supabase
      .from("stock_movements")
      .select("*, orders(code)")
      .eq("plushie_id", product.id)
      .order("created_at", { ascending: false })
      .limit(80);
    setHistoryRows(data || []);
    setHistoryLoading(false);
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Inventario</h1>
          <p>Stock real, reposiciones y trazabilidad de cada movimiento.</p>
        </div>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={load} disabled={loading}>
          Actualizar
        </button>
      </div>

      {message && <div className="adm-notice adm-notice--success">{message}</div>}
      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <div className="adm-card adm-card--flush">
        <div style={{ padding: 16 }}>
          <div className="adm-filters" style={{ marginBottom: 0 }}>
            <div style={{ position: "relative", flex: "1 1 260px" }}>
              <Search size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--adm-muted)" }} />
              <input className="adm-search" style={{ paddingLeft: 30, width: "100%" }} placeholder="Buscar producto..." value={search} onChange={(event) => setSearch(event.target.value)} />
            </div>
            <select className="adm-select" style={{ width: 170 }} value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">Todo el inventario</option>
              <option value="low">Stock bajo</option>
              <option value="out">Agotados</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div style={{ padding: 16 }}><div className="adm-skeleton" /></div>
        ) : filtered.length === 0 ? (
          <div className="adm-empty"><h3>Sin resultados</h3><p>Prueba otro filtro o crea un producto.</p></div>
        ) : (
          <div className="adm-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Stock</th>
                  <th>Umbral</th>
                  <th>Precio</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => (
                  <tr key={product.id}>
                    <td>
                      <div className="adm-table__product">
                        <img src={getMainImage(product)} alt="" className="adm-table__thumb" />
                        <div>
                          <div className="adm-table__name">{product.name} {product.size_cm ? `${product.size_cm}cm` : ""}</div>
                          <div className="adm-table__meta">{product.active ? "Publicado" : "Archivado"}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div className="adm-stock-edit">
                        <input
                          className="adm-input adm-input--stock"
                          type="number"
                          min="0"
                          value={stockDrafts[product.id] ?? product.stock ?? 0}
                          onChange={(event) => setStockDrafts((prev) => ({ ...prev, [product.id]: event.target.value }))}
                          aria-label={`Stock de ${product.name}`}
                        />
                        <button
                          type="button"
                          className="adm-icon-btn"
                          onClick={() => saveQuickStock(product)}
                          disabled={savingStock === product.id || Number(stockDrafts[product.id] ?? product.stock) === Number(product.stock)}
                          title="Guardar stock"
                        >
                          {savingStock === product.id ? "..." : <Check size={13} />}
                        </button>
                      </div>
                    </td>
                    <td className="adm-table__meta">{product.low_stock_threshold || 2}</td>
                    <td className="adm-money">{formatMoney(product.price)}</td>
                    <td>
                      <div className="adm-table__actions">
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openAdjust(product, 1)}>Reponer</button>
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openAdjust(product, -1)}>Ajustar</button>
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openHistory(product)} aria-label="Historial">
                          <History size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {adjust && (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" aria-label="Ajustar stock">
          <form className="adm-modal" onSubmit={handleAdjust}>
            <div className="adm-modal__head">
              <h3>Ajustar stock · {adjust.name}</h3>
              <button type="button" className="adm-icon-btn" onClick={() => setAdjust(null)} aria-label="Cerrar"><X size={15} /></button>
            </div>
            <div className="adm-modal__body">
              <div className="adm-notice">Stock actual: <strong>{adjust.stock}</strong> unidades.</div>
              <div className="adm-form__row">
                <div className="adm-field">
                  <label className="adm-label">Cantidad (+ / −)</label>
                  <input className="adm-input" type="number" value={amount} onChange={(event) => setAmount(event.target.value)} />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Motivo</label>
                  <select className="adm-select" value={reason} onChange={(event) => setReason(event.target.value)}>
                    {REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
              </div>
              <div className="adm-field">
                <label className="adm-label">Nota</label>
                <input className="adm-input" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Ej: llegó reposición, ajuste por conteo..." />
              </div>
              {error && <div className="adm-notice adm-notice--error">{error}</div>}
            </div>
            <div className="adm-modal__foot">
              <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setAdjust(null)}>Cancelar</button>
              <button type="submit" className="adm-btn" disabled={saving}>{saving ? "Guardando..." : "Aplicar ajuste"}</button>
            </div>
          </form>
        </div>
      )}

      {history && (
        <>
          <div className="adm-drawer-overlay" onClick={() => setHistory(null)} aria-hidden="true" />
          <aside className="adm-drawer" role="dialog" aria-modal="true" aria-label={`Historial de ${history.name}`}>
            <div className="adm-drawer__head">
              <div>
                <div className="adm-table__meta">Historial de stock</div>
                <h2>{history.name}</h2>
              </div>
              <button type="button" className="adm-icon-btn" onClick={() => setHistory(null)} aria-label="Cerrar"><X size={16} /></button>
            </div>
            <div className="adm-drawer__body">
              {historyLoading ? <div className="adm-skeleton" /> : historyRows.length === 0 ? (
                <div className="adm-empty"><p>Sin movimientos registrados.</p></div>
              ) : (
                <div className="adm-card">
                  {historyRows.map((row) => (
                    <button
                      type="button"
                      className="adm-order-line adm-order-line--button"
                      key={row.id}
                      onClick={() => setMovementDetail(row)}
                    >
                      <div>
                        <strong>{reasonLabel(row.reason)}</strong>
                        <div className="adm-table__meta">{formatDate(row.created_at)} · {row.note || "Sin nota"}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <span className={`adm-badge ${row.delta > 0 ? "adm-badge--green" : "adm-badge--red"}`}>{row.delta > 0 ? "+" : ""}{row.delta}</span>
                        <div className="adm-table__meta">Quedó {row.stock_after}</div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </>
      )}
      {movementDetail && (
        <div className="adm-modal-overlay" role="dialog" aria-modal="true" aria-label="Detalle del movimiento">
          <div className="adm-modal">
            <div className="adm-modal__head">
              <h3>Detalle del movimiento</h3>
              <button type="button" className="adm-icon-btn" onClick={() => setMovementDetail(null)} aria-label="Cerrar">
                <X size={15} />
              </button>
            </div>
            <div className="adm-modal__body">
              <div className="adm-notice">
                {history?.name} · {reasonLabel(movementDetail.reason)}
              </div>
              <div className="adm-detail-grid">
                <span>Cambio</span>
                <strong className={movementDetail.delta > 0 ? "adm-positive" : "adm-negative"}>
                  {movementDetail.delta > 0 ? "+" : ""}{movementDetail.delta} uds
                </strong>
                <span>Stock después</span>
                <strong>{movementDetail.stock_after} uds</strong>
                <span>Fecha</span>
                <strong>{formatDate(movementDetail.created_at)}</strong>
                <span>Pedido</span>
                <strong>{movementDetail.orders?.code || "—"}</strong>
                <span>Nota</span>
                <strong>{movementDetail.note || "Sin nota"}</strong>
                <span>Registrado por</span>
                <strong>{movementDetail.created_by ? movementDetail.created_by.slice(0, 8) : "Sistema / web"}</strong>
              </div>
            </div>
            <div className="adm-modal__foot">
              <button type="button" className="adm-btn" onClick={() => setMovementDetail(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
