import { useEffect, useMemo, useState } from "react";
import { Download, FileSpreadsheet, FileText, TrendingUp } from "lucide-react";
import { supabase } from "../lib/supabase";
import { formatDate, formatMoney } from "../lib/format";
import { downloadCsv, orderStatus, paymentStatus } from "./adminHelpers";
import { exportSalesExcel, exportSalesPdf, flattenReportItems } from "../lib/reportExport";

const today = () => new Date().toISOString().slice(0, 10);
const PAYMENT_LABELS = {
  cash_usd: "Efectivo USD",
  cash_bs: "Efectivo Bs",
  pago_movil: "Pago Móvil",
  zelle: "Zelle",
  binance: "Binance",
  credit: "Crédito",
  multiple: "Pago mixto",
};
const startOfMonth = () => {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().slice(0, 10);
};

export default function Reports() {
  const [startDate, setStartDate] = useState(startOfMonth());
  const [endDate, setEndDate] = useState(today());
  const [orders, setOrders] = useState([]);
  const [subscribers, setSubscribers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState("");

  useEffect(() => {
    supabase
      .from("subscribers")
      .select("email, source, created_at")
      .order("created_at", { ascending: false })
      .limit(1000)
      .then(({ data }) => setSubscribers(data || []));
  }, []);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      const start = new Date(`${startDate}T00:00:00`).toISOString();
      const end = new Date(`${endDate}T23:59:59.999`).toISOString();
      const { data, error: fetchError } = await supabase
        .from("orders")
        .select("*, order_items(*)")
        .gte("created_at", start)
        .lte("created_at", end)
        .order("created_at", { ascending: false });
      if (!mounted) return;
      if (fetchError) setError("No se pudieron cargar los reportes.");
      else setOrders(data || []);
      setLoading(false);
    };
    load();
    return () => {
      mounted = false;
    };
  }, [startDate, endDate]);

  const stats = useMemo(() => {
    const valid = orders.filter((order) => order.status !== "cancelled");
    const revenue = valid.reduce((sum, order) => sum + Number(order.total || 0), 0);
    const units = valid.flatMap((order) => order.order_items || []).reduce((sum, item) => sum + item.quantity, 0);
    const average = valid.length ? revenue / valid.length : 0;
    const topMap = new Map();
    const paymentMap = new Map();
    const categoryMap = new Map();
    valid.forEach((order) => {
      const method = PAYMENT_LABELS[order.payment_method] || order.payment_method || "Sin método";
      paymentMap.set(method, (paymentMap.get(method) || 0) + Number(order.total || 0));
      (order.order_items || []).forEach((item) => {
        const current = topMap.get(item.name) || { name: item.name, quantity: 0, total: 0 };
        current.quantity += item.quantity;
        current.total += Number(item.line_total || 0);
        topMap.set(item.name, current);

        const categoryName = item.category_name || "Sin categoría";
        const category = categoryMap.get(categoryName) || { category: categoryName, quantity: 0, total: 0 };
        category.quantity += item.quantity;
        category.total += Number(item.line_total || 0);
        categoryMap.set(categoryName, category);
      });
    });
    return {
      valid,
      revenue,
      orders: valid.length,
      units,
      average,
      top: [...topMap.values()].sort((a, b) => b.quantity - a.quantity).slice(0, 8),
      payments: [...paymentMap.entries()].sort((a, b) => b[1] - a[1]),
      categories: [...categoryMap.values()].sort((a, b) => b.total - a.total),
      maxTop: Math.max(1, ...[...topMap.values()].map((item) => item.quantity)),
    };
  }, [orders]);

  const exportSubscribers = () => {
    downloadCsv(
      "pixelplush-suscriptores.csv",
      subscribers.map((subscriber) => ({
        correo: subscriber.email,
        origen: subscriber.source,
        fecha: formatDate(subscriber.created_at),
      }))
    );
  };

  const exportReport = () => {
    const rows = stats.valid.map((order) => ({
      codigo: order.code,
      fecha: formatDate(order.created_at),
      cliente: order.customer_name,
      telefono: order.customer_phone,
      total_usd: Number(order.total).toFixed(2),
      pago: PAYMENT_LABELS[order.payment_method] || order.payment_method || "",
      estado: orderStatus(order.status).label,
      pago_estado: paymentStatus(order.payment_status).label,
      origen: order.source,
    }));
    downloadCsv(`pixelplush-ventas-${startDate}-${endDate}.csv`, rows);
  };

  const reportPayload = () => ({
    orders: stats.valid.map((order) => ({
      code: order.code,
      date: formatDate(order.created_at),
      customer: order.customer_name,
      phone: order.customer_phone,
      total: Number(order.total).toFixed(2),
      payment: PAYMENT_LABELS[order.payment_method] || order.payment_method || "—",
      status: orderStatus(order.status).label,
      source: order.source,
    })),
    items: flattenReportItems(stats.valid),
    categories: stats.categories,
    top: stats.top,
    summary: {
      revenue: stats.revenue,
      orders: stats.orders,
      units: stats.units,
      average: stats.average,
      startDate,
      endDate,
    },
    filename: `pixelplush-ventas-${startDate}-${endDate}`,
  });

  const handleExportExcel = async () => {
    setExporting("excel");
    try {
      await exportSalesExcel(reportPayload());
    } catch {
      setError("No se pudo generar el Excel.");
    } finally {
      setExporting("");
    }
  };

  const handleExportPdf = async () => {
    setExporting("pdf");
    try {
      await exportSalesPdf(reportPayload());
    } catch {
      setError("No se pudo generar el PDF.");
    } finally {
      setExporting("");
    }
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Reportes</h1>
          <p>Ventas, unidades, top productos y métodos de pago en el rango elegido.</p>
        </div>
        <div className="adm-actions" style={{ margin: 0 }}>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={handleExportExcel} disabled={stats.valid.length === 0 || exporting === "excel"}>
            <FileSpreadsheet size={14} /> {exporting === "excel" ? "Generando..." : "Excel"}
          </button>
          <button type="button" className="adm-btn adm-btn--ghost" onClick={handleExportPdf} disabled={stats.valid.length === 0 || exporting === "pdf"}>
            <FileText size={14} /> {exporting === "pdf" ? "Generando..." : "PDF"}
          </button>
          <button type="button" className="adm-btn" onClick={exportReport} disabled={stats.valid.length === 0}>
            <Download size={14} /> CSV
          </button>
        </div>
      </div>

      <div className="adm-card">
        <div className="adm-filters" style={{ marginBottom: 0 }}>
          <div className="adm-field" style={{ minWidth: 160 }}>
            <label className="adm-label">Desde</label>
            <input className="adm-input" type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} />
          </div>
          <div className="adm-field" style={{ minWidth: 160 }}>
            <label className="adm-label">Hasta</label>
            <input className="adm-input" type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} />
          </div>
          <span className="adm-table__meta" style={{ alignSelf: "end", paddingBottom: 10 }}>{stats.orders} pedidos · {stats.units} unidades</span>
        </div>
      </div>

      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <div className="adm-grid">
        <div className="adm-kpi"><div className="adm-kpi__icon"><TrendingUp size={18} /></div><div><div className="adm-kpi__value">{formatMoney(stats.revenue)}</div><div className="adm-kpi__label">Ingresos</div></div></div>
        <div className="adm-kpi adm-kpi--blue"><div className="adm-kpi__icon"><TrendingUp size={18} /></div><div><div className="adm-kpi__value">{stats.orders}</div><div className="adm-kpi__label">Pedidos</div></div></div>
        <div className="adm-kpi adm-kpi--green"><div className="adm-kpi__icon"><TrendingUp size={18} /></div><div><div className="adm-kpi__value">{stats.units}</div><div className="adm-kpi__label">Unidades vendidas</div></div></div>
        <div className="adm-kpi adm-kpi--amber"><div className="adm-kpi__icon"><TrendingUp size={18} /></div><div><div className="adm-kpi__value">{formatMoney(stats.average)}</div><div className="adm-kpi__label">Ticket promedio</div></div></div>
      </div>

      <div className="adm-grid adm-grid--2">
        <div className="adm-card">
          <div className="adm-card__head"><div className="adm-card__title">Top productos</div></div>
          {loading ? <div className="adm-skeleton" style={{ minHeight: 160 }} /> : stats.top.length === 0 ? (
            <div className="adm-empty"><p>Sin ventas en el rango.</p></div>
          ) : (
            <div style={{ display: "grid", gap: 12 }}>
              {stats.top.map((item, index) => (
                <div key={item.name} style={{ display: "grid", gridTemplateColumns: "22px 1fr auto", gap: 10, alignItems: "center" }}>
                  <span className="adm-badge adm-badge--purple">{index + 1}</span>
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>{item.name}</div>
                    <div style={{ height: 6, background: "var(--adm-surface-2)", borderRadius: 99, marginTop: 4 }}>
                      <div style={{ width: `${Math.max(5, (item.quantity / stats.maxTop) * 100)}%`, height: 6, background: "var(--adm-accent)", borderRadius: 99 }} />
                    </div>
                  </div>
                  <div style={{ textAlign: "right", fontSize: 11 }}><strong>{item.quantity} uds</strong><div className="adm-table__meta">{formatMoney(item.total)}</div></div>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="adm-card">
          <div className="adm-card__head"><div className="adm-card__title">Métodos de pago</div></div>
          {stats.payments.length === 0 ? <div className="adm-empty"><p>Sin pagos registrados.</p></div> : (
            <div style={{ display: "grid", gap: 10 }}>
              {stats.payments.map(([method, total]) => (
                <div key={method} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "7px 0", borderBottom: "1px solid var(--adm-border)" }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{method}</span><span className="adm-money">{formatMoney(total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="adm-card">
          <div className="adm-card__head"><div className="adm-card__title">Ventas por categoría</div></div>
          {stats.categories.length === 0 ? <div className="adm-empty"><p>Sin ventas en el rango.</p></div> : (
            <div style={{ display: "grid", gap: 10 }}>
              {stats.categories.map((category) => (
                <div key={category.category} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, padding: "7px 0", borderBottom: "1px solid var(--adm-border)" }}>
                  <span style={{ fontSize: 12, fontWeight: 600 }}>{category.category}</span>
                  <span className="adm-table__meta">{category.quantity} uds · {formatMoney(category.total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="adm-grid adm-grid--2">
        <div className="adm-card">
          <div className="adm-card__head">
            <div>
              <div className="adm-card__title">Suscriptores del newsletter</div>
              <div className="adm-table__meta">{subscribers.length} correos guardados</div>
            </div>
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={exportSubscribers} disabled={subscribers.length === 0}>
              <Download size={12} /> Exportar
            </button>
          </div>
          {subscribers.length === 0 ? (
            <div className="adm-empty"><p>Aún no hay correos suscritos.</p></div>
          ) : (
            <div style={{ display: "grid", gap: 8 }}>
              {subscribers.slice(0, 8).map((subscriber) => (
                <div key={subscriber.email} className="adm-order-line">
                  <span>{subscriber.email}</span>
                  <span className="adm-table__meta">{formatDate(subscriber.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="adm-card">
          <div className="adm-card__head"><div className="adm-card__title">Notas del reporte</div></div>
          <p className="adm-table__meta" style={{ fontSize: 12, lineHeight: 1.7 }}>
            Los pedidos cancelados no se incluyen en ingresos ni unidades.
            Las compras históricas migradas aparecen como <strong>manual / delivered</strong>.
            El CSV de ventas incluye cliente, total, pago y origen.
          </p>
        </div>
      </div>

      <div className="adm-card adm-card--flush">
        <div className="adm-card__head" style={{ padding: "16px 16px 0" }}><div className="adm-card__title">Pedidos del rango</div><span className="adm-table__meta">{stats.valid.length} pedidos</span></div>
        {loading ? <div style={{ padding: 16 }}><div className="adm-skeleton" /></div> : stats.valid.length === 0 ? <div className="adm-empty"><p>No hay pedidos en este rango.</p></div> : (
          <div className="adm-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="adm-table">
              <thead><tr><th>Código</th><th>Fecha</th><th>Cliente</th><th>Total</th><th>Pago</th><th>Estado</th></tr></thead>
              <tbody>
                {stats.valid.map((order) => (
                  <tr key={order.id}>
                    <td style={{ fontWeight: 600 }}>{order.code}</td>
                    <td className="adm-table__meta">{formatDate(order.created_at)}</td>
                    <td>{order.customer_name}</td>
                    <td className="adm-money">{formatMoney(order.total)}</td>
                    <td className="adm-table__meta">{PAYMENT_LABELS[order.payment_method] || order.payment_method || "—"}</td>
                    <td><span className={`adm-badge ${orderStatus(order.status).className}`}>{orderStatus(order.status).label}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
