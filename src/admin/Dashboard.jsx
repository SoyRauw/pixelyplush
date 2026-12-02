import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowRight, BarChart3, Boxes, Package, ShoppingBag } from "lucide-react";
import { supabase } from "../lib/supabase";
import { formatDate, formatMoney } from "../lib/format";
import { orderStatus } from "./adminHelpers";

const DAYS = 7;

export default function Dashboard({ onTab }) {
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      const [ordersRes, productsRes, customersRes] = await Promise.all([
        supabase
          .from("orders")
          .select("*, order_items(*)")
          .order("created_at", { ascending: false })
          .limit(200),
        supabase.from("plushies").select("*").order("name"),
        supabase.from("customers").select("id", { count: "exact", head: true }),
      ]);
      if (!mounted) return;
      setOrders(ordersRes.data || []);
      setProducts(productsRes.data || []);
      setCustomers(customersRes.count || 0);
      setLoading(false);
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  const stats = useMemo(() => {
    const valid = orders.filter((order) => order.status !== "cancelled");
    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthSales = valid
      .filter((order) => new Date(order.created_at) >= monthStart)
      .reduce((sum, order) => sum + Number(order.total || 0), 0);
    const pending = orders.filter((order) => order.status === "pending").length;
    const lowStock = products.filter(
      (product) => Number(product.stock) > 0 && Number(product.stock) <= Number(product.low_stock_threshold || 2)
    );
    const outStock = products.filter((product) => Number(product.stock) <= 0);
    const units = valid.flatMap((order) => order.order_items || []).reduce((sum, item) => sum + item.quantity, 0);
    const average = valid.length ? valid.reduce((sum, order) => sum + Number(order.total || 0), 0) / valid.length : 0;
    return {
      monthSales,
      pending,
      lowStock,
      outStock,
      products: products.length,
      customers,
      units,
      average,
      recent: orders.slice(0, 5),
      valid,
    };
  }, [orders, products, customers]);

  const daily = useMemo(() => {
    const days = Array.from({ length: DAYS }).map((_, index) => {
      const date = new Date();
      date.setDate(date.getDate() - (DAYS - 1 - index));
      const key = date.toISOString().slice(0, 10);
      const total = stats.valid
        .filter((order) => String(order.created_at).slice(0, 10) === key)
        .reduce((sum, order) => sum + Number(order.total || 0), 0);
      return { key, label: date.toLocaleDateString("es-VE", { weekday: "short" }), total };
    });
    const max = Math.max(1, ...days.map((day) => day.total));
    return { days, max };
  }, [stats.valid]);

  const topProducts = useMemo(() => {
    const map = new Map();
    stats.valid.forEach((order) => {
      (order.order_items || []).forEach((item) => {
        const current = map.get(item.name) || { name: item.name, quantity: 0, total: 0 };
        current.quantity += item.quantity;
        current.total += Number(item.line_total || 0);
        map.set(item.name, current);
      });
    });
    return [...map.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 5);
  }, [stats.valid]);

  if (loading) {
    return (
      <div className="adm-grid">
        {[1, 2, 3, 4].map((item) => (
          <div className="adm-skeleton" key={item} />
        ))}
      </div>
    );
  }

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Dashboard</h1>
          <p>Bienvenido de vuelta. Esto es lo que está pasando en Pixel &amp; Plush.</p>
        </div>
        <div className="adm-actions">
          <button type="button" className="adm-btn adm-btn--ghost" onClick={() => onTab("reports")}>
            <BarChart3 size={14} /> Reportes
          </button>
          <button type="button" className="adm-btn" onClick={() => onTab("pos")}>
            <ShoppingBag size={14} /> Nueva venta
          </button>
        </div>
      </div>

      <div className="adm-grid">
        <div className="adm-kpi">
          <div className="adm-kpi__icon"><ShoppingBag size={18} /></div>
          <div>
            <div className="adm-kpi__value">{formatMoney(stats.monthSales)}</div>
            <div className="adm-kpi__label">Ventas del mes</div>
            <div className="adm-kpi__hint">{stats.valid.length} pedidos registrados</div>
          </div>
        </div>
        <div className="adm-kpi adm-kpi--amber">
          <div className="adm-kpi__icon"><Package size={18} /></div>
          <div>
            <div className="adm-kpi__value">{stats.pending}</div>
            <div className="adm-kpi__label">Pedidos pendientes</div>
            <div className="adm-kpi__hint">Requieren confirmación</div>
          </div>
        </div>
        <div className="adm-kpi adm-kpi--red">
          <div className="adm-kpi__icon"><AlertTriangle size={18} /></div>
          <div>
            <div className="adm-kpi__value">{stats.lowStock.length}</div>
            <div className="adm-kpi__label">Stock bajo</div>
            <div className="adm-kpi__hint">{stats.outStock.length} agotados</div>
          </div>
        </div>
        <div className="adm-kpi adm-kpi--blue">
          <div className="adm-kpi__icon"><Boxes size={18} /></div>
          <div>
            <div className="adm-kpi__value">{stats.products}</div>
            <div className="adm-kpi__label">Productos activos</div>
            <div className="adm-kpi__hint">{stats.customers} clientes registrados</div>
          </div>
        </div>
      </div>

      <div className="adm-grid adm-grid--2">
        <div className="adm-card">
          <div className="adm-card__head">
            <div>
              <div className="adm-card__title">Ventas últimos {DAYS} días</div>
              <div className="adm-table__meta">Pedidos no cancelados</div>
            </div>
            <span className="adm-badge adm-badge--purple">{formatMoney(stats.valid.reduce((sum, order) => sum + Number(order.total || 0), 0))}</span>
          </div>
          <div style={{ display: "flex", alignItems: "flex-end", gap: 10, height: 180, paddingTop: 12 }}>
            {daily.days.map((day) => (
              <div key={day.key} style={{ flex: 1, textAlign: "center", display: "grid", gap: 6, alignContent: "end", height: "100%" }}>
                <div
                  title={formatMoney(day.total)}
                  style={{
                    height: `${Math.max(6, (day.total / daily.max) * 130)}px`,
                    background: day.total > 0 ? "var(--adm-accent)" : "var(--adm-surface-2)",
                    borderRadius: 6,
                    minHeight: 6,
                  }}
                />
                <span style={{ fontSize: 10, color: "var(--adm-muted)", textTransform: "capitalize" }}>{day.label}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="adm-card">
          <div className="adm-card__head">
            <div className="adm-card__title">Por reponer</div>
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onTab("inventory")}>
              Ver inventario <ArrowRight size={12} />
            </button>
          </div>
          {stats.lowStock.length === 0 && stats.outStock.length === 0 ? (
            <div className="adm-empty">
              <h3>Todo en orden</h3>
              <p>No hay productos con stock bajo.</p>
            </div>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {[...stats.lowStock, ...stats.outStock].slice(0, 6).map((product) => (
                <div key={product.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "7px 0", borderBottom: "1px solid var(--adm-border)" }}>
                  <span style={{ fontWeight: 600 }}>{product.name} {product.size_cm ? `${product.size_cm}cm` : ""}</span>
                  <span className={`adm-badge ${Number(product.stock) <= 0 ? "adm-badge--red" : "adm-badge--amber"}`}>
                    {Number(product.stock) <= 0 ? "Agotado" : `${product.stock} uds`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="adm-grid adm-grid--2">
        <div className="adm-card adm-card--flush">
          <div className="adm-card__head" style={{ padding: "16px 16px 0" }}>
            <div className="adm-card__title">Pedidos recientes</div>
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => onTab("orders")}>
              Ver todos
            </button>
          </div>
          <div className="adm-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Cliente</th>
                  <th>Total</th>
                  <th>Estado</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {stats.recent.map((order) => (
                  <tr key={order.id}>
                    <td style={{ fontWeight: 600 }}>{order.code}</td>
                    <td>{order.customer_name}</td>
                    <td className="adm-money">{formatMoney(order.total)}</td>
                    <td><span className={`adm-badge ${orderStatus(order.status).className}`}>{orderStatus(order.status).label}</span></td>
                    <td className="adm-table__meta">{formatDate(order.created_at)}</td>
                  </tr>
                ))}
                {stats.recent.length === 0 && (
                  <tr><td colSpan={5} className="adm-empty">Aún no hay pedidos.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="adm-card">
          <div className="adm-card__head">
            <div className="adm-card__title">Top productos</div>
            <span className="adm-table__meta">{stats.units} unidades vendidas</span>
          </div>
          {topProducts.length === 0 ? (
            <div className="adm-empty"><p>Aún no hay ventas para calcular el top.</p></div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {topProducts.map((product, index) => (
                <div key={product.name} style={{ display: "grid", gridTemplateColumns: "24px 1fr auto", gap: 10, alignItems: "center" }}>
                  <span className="adm-badge adm-badge--purple">{index + 1}</span>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 12 }}>{product.name}</div>
                    <div style={{ height: 6, background: "var(--adm-surface-2)", borderRadius: 99, marginTop: 4 }}>
                      <div style={{ width: `${Math.max(6, (product.quantity / topProducts[0].quantity) * 100)}%`, height: 6, background: "var(--adm-accent)", borderRadius: 99 }} />
                    </div>
                  </div>
                  <span className="adm-money" style={{ fontSize: 12 }}>{product.quantity} uds</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
