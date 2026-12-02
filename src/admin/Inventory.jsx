import { useEffect, useMemo, useState } from "react";
import { History, Search, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { getMainImage } from "../lib/images";
import { formatDate, formatMoney } from "../lib/format";

const REASONS = [
  ["restock", "Reposición"],
  ["adjustment", "Ajuste manual"],
  ["return", "Devolución"],
];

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
      return product.name.toLowerCase().includes(term);
    });
  }, [products, search, filter]);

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
    setHistoryLoading(true);
    const { data } = await supabase
      .from("stock_movements")
      .select("*")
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
                      <span className={`adm-badge ${Number(product.stock) <= 0 ? "adm-badge--red" : Number(product.stock) <= Number(product.low_stock_threshold || 2) ? "adm-badge--amber" : "adm-badge--green"}`}>
                        {product.stock} uds
                      </span>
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
                    <div className="adm-order-line" key={row.id}>
                      <div>
                        <strong>{row.reason}</strong>
                        <div className="adm-table__meta">{formatDate(row.created_at)} · {row.note || "Sin nota"}</div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <span className={`adm-badge ${row.delta > 0 ? "adm-badge--green" : "adm-badge--red"}`}>{row.delta > 0 ? "+" : ""}{row.delta}</span>
                        <div className="adm-table__meta">Quedó {row.stock_after}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </>
      )}
    </>
  );
}
