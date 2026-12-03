import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Package,
  Plus,
  Receipt,
  RefreshCw,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { formatMoney } from "../lib/format";

const today = () => new Date().toISOString().slice(0, 10);
const startOfMonth = () => {
  const date = new Date();
  return new Date(date.getFullYear(), date.getMonth(), 1).toISOString().slice(0, 10);
};

const landedCost = (cost) =>
  (Number(cost?.cost) || 0) +
  (Number(cost?.shipping_cost) || 0) +
  (Number(cost?.freight_cost) || 0);

const formatExpenseDate = (value) => {
  if (!value) return "—";
  const [year, month, day] = String(value).split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

export default function Finance() {
  const [startDate, setStartDate] = useState(startOfMonth());
  const [endDate, setEndDate] = useState(today());
  const [orders, setOrders] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [costs, setCosts] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [backfilling, setBackfilling] = useState(false);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({
    expense_date: today(),
    category_id: "",
    description: "",
    amount: "",
    notes: "",
  });

  const load = async () => {
    setLoading(true);
    setError("");
    const start = new Date(`${startDate}T00:00:00`).toISOString();
    const end = new Date(`${endDate}T23:59:59.999`).toISOString();
    const [orderResult, expenseResult, categoryResult, productResult, costResult] = await Promise.all([
      supabase
        .from("orders")
        .select("id, code, total, status, payment_status, created_at, order_items(name, quantity, line_total, unit_cost, category_name)")
        .gte("created_at", start)
        .lte("created_at", end)
        .order("created_at", { ascending: false }),
      supabase
        .from("expenses")
        .select("*, expense_categories(name, color)")
        .gte("expense_date", startDate)
        .lte("expense_date", endDate)
        .order("expense_date", { ascending: false }),
      supabase.from("expense_categories").select("*").order("name"),
      supabase.from("plushies").select("id, name, stock"),
      supabase.from("product_costs").select("*"),
    ]);
    if (orderResult.error || expenseResult.error) setError("No se pudieron cargar las finanzas.");
    setOrders(orderResult.data || []);
    setExpenses(expenseResult.data || []);
    setCategories(categoryResult.data || []);
    setProducts(productResult.data || []);
    setCosts(new Map((costResult.data || []).map((row) => [row.plushie_id, row])));
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [startDate, endDate]);

  const stats = useMemo(() => {
    const valid = orders.filter((order) => order.payment_status === "paid" && order.status !== "cancelled");
    const revenue = valid.reduce((sum, order) => sum + Number(order.total || 0), 0);
    const items = valid.flatMap((order) => order.order_items || []);
    let cogs = 0;
    let missingCostItems = 0;
    const byProduct = new Map();

    items.forEach((item) => {
      const hasCost = item.unit_cost !== null && item.unit_cost !== undefined;
      if (!hasCost) missingCostItems += 1;
      const lineCost = hasCost ? Number(item.unit_cost) * item.quantity : 0;
      const lineRevenue = Number(item.line_total || 0);
      cogs += lineCost;

      const current = byProduct.get(item.name) || {
        name: item.name,
        quantity: 0,
        revenue: 0,
        cost: 0,
        missingCost: false,
      };
      current.quantity += item.quantity;
      current.revenue += lineRevenue;
      current.cost += lineCost;
      current.missingCost = current.missingCost || !hasCost;
      byProduct.set(item.name, current);
    });

    const expensesTotal = expenses.reduce((sum, expense) => sum + Number(expense.amount || 0), 0);
    const grossProfit = revenue - cogs;
    const netProfit = grossProfit - expensesTotal;
    const margin = revenue > 0 ? (netProfit / revenue) * 100 : 0;

    const inventoryValue = products.reduce((sum, product) => {
      const cost = costs.get(product.id);
      return sum + Number(product.stock || 0) * landedCost(cost);
    }, 0);
    const productsWithoutCost = products.filter((product) => {
      const cost = costs.get(product.id);
      return !cost || landedCost(cost) <= 0;
    }).length;

    const expensesByCategory = new Map();
    expenses.forEach((expense) => {
      const name = expense.expense_categories?.name || "Sin categoría";
      expensesByCategory.set(name, (expensesByCategory.get(name) || 0) + Number(expense.amount || 0));
    });

    return {
      valid,
      revenue,
      cogs,
      grossProfit,
      expensesTotal,
      netProfit,
      margin,
      inventoryValue,
      missingCostItems,
      productsWithoutCost,
      top: [...byProduct.values()]
        .map((item) => ({ ...item, profit: item.revenue - item.cost }))
        .sort((a, b) => b.profit - a.profit)
        .slice(0, 8),
      expensesByCategory: [...expensesByCategory.entries()].sort((a, b) => b[1] - a[1]),
    };
  }, [orders, expenses, products, costs]);

  const addExpense = async (event) => {
    event.preventDefault();
    if (!form.amount || Number(form.amount) <= 0) {
      setError("El monto del gasto debe ser mayor a 0.");
      return;
    }
    setSaving(true);
    setError("");
    const { error: insertError } = await supabase.from("expenses").insert([{
      expense_date: form.expense_date,
      category_id: form.category_id || null,
      description: form.description.trim() || null,
      amount: Number(form.amount),
      notes: form.notes.trim() || null,
    }]);
    setSaving(false);
    if (insertError) {
      setError("No se pudo guardar el gasto.");
      return;
    }
    setForm({ expense_date: today(), category_id: "", description: "", amount: "", notes: "" });
    await load();
  };

  const removeExpense = async (expense) => {
    if (!window.confirm(`¿Borrar el gasto de ${formatMoney(expense.amount)}?`)) return;
    const { error: deleteError } = await supabase.from("expenses").delete().eq("id", expense.id);
    if (deleteError) setError("No se pudo borrar el gasto.");
    else await load();
  };

  const backfillCosts = async () => {
    setBackfilling(true);
    setError("");
    setMessage("");
    const { data, error: rpcError } = await supabase.rpc("backfill_order_item_costs");
    setBackfilling(false);
    if (rpcError) {
      setError(rpcError.message || "No se pudieron recalcular los costos históricos.");
      return;
    }
    setMessage(`${data || 0} línea(s) de venta actualizadas con el costo actual.`);
    await load();
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Finanzas</h1>
          <p>Ingresos, costo de ventas, gastos, ganancia neta, margen e inventario.</p>
        </div>
        <button type="button" className="adm-btn adm-btn--ghost" onClick={backfillCosts} disabled={backfilling}>
          <RefreshCw size={14} /> {backfilling ? "Recalculando..." : "Recalcular costos históricos"}
        </button>
      </div>

      {message && <div className="adm-notice adm-notice--success">{message}</div>}
      {error && <div className="adm-notice adm-notice--error">{error}</div>}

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
          <span className="adm-table__meta" style={{ alignSelf: "end", paddingBottom: 10 }}>
            Solo pedidos pagados y no cancelados
          </span>
        </div>
      </div>

      <div className="adm-grid">
        <div className="adm-kpi"><div className="adm-kpi__icon"><Wallet size={18} /></div><div><div className="adm-kpi__value">{formatMoney(stats.revenue)}</div><div className="adm-kpi__label">Ingresos</div></div></div>
        <div className="adm-kpi adm-kpi--amber"><div className="adm-kpi__icon"><Package size={18} /></div><div><div className="adm-kpi__value">{formatMoney(stats.cogs)}</div><div className="adm-kpi__label">Costo de ventas</div></div></div>
        <div className="adm-kpi adm-kpi--green"><div className="adm-kpi__icon"><TrendingUp size={18} /></div><div><div className="adm-kpi__value">{formatMoney(stats.grossProfit)}</div><div className="adm-kpi__label">Ganancia bruta</div></div></div>
        <div className="adm-kpi adm-kpi--blue"><div className="adm-kpi__icon"><Receipt size={18} /></div><div><div className="adm-kpi__value">{formatMoney(stats.expensesTotal)}</div><div className="adm-kpi__label">Gastos</div></div></div>
        <div className="adm-kpi"><div className="adm-kpi__icon"><Wallet size={18} /></div><div><div className="adm-kpi__value">{formatMoney(stats.netProfit)}</div><div className="adm-kpi__label">Ganancia neta</div></div></div>
        <div className="adm-kpi adm-kpi--green"><div className="adm-kpi__icon"><TrendingUp size={18} /></div><div><div className="adm-kpi__value">{stats.margin.toFixed(1)}%</div><div className="adm-kpi__label">Margen neto</div></div></div>
        <div className="adm-kpi adm-kpi--amber"><div className="adm-kpi__icon"><Package size={18} /></div><div><div className="adm-kpi__value">{formatMoney(stats.inventoryValue)}</div><div className="adm-kpi__label">Valor del inventario</div></div></div>
      </div>

      {(stats.missingCostItems > 0 || stats.productsWithoutCost > 0) && (
        <div className="adm-notice adm-notice--error">
          <AlertTriangle size={14} /> Hay {stats.missingCostItems} línea(s) de venta sin costo y {stats.productsWithoutCost} producto(s) sin costo. La ganancia puede estar inflada. Completa los costos en Productos.
        </div>
      )}

      <div className="adm-grid adm-grid--2">
        <div className="adm-card">
          <div className="adm-card__head"><div className="adm-card__title">Top productos por ganancia</div></div>
          {loading ? <div className="adm-skeleton" style={{ minHeight: 180 }} /> : stats.top.length === 0 ? (
            <div className="adm-empty"><p>Sin ventas pagadas en el rango.</p></div>
          ) : (
            <div style={{ display: "grid", gap: 10 }}>
              {stats.top.map((item) => (
                <div key={item.name} className="adm-order-line">
                  <div>
                    <strong>{item.name}</strong>
                    <div className="adm-table__meta">
                      {item.quantity} uds · Ingresos {formatMoney(item.revenue)}
                      {item.missingCost ? " · sin costo" : ` · costo ${formatMoney(item.cost)}`}
                    </div>
                  </div>
                  <strong className={item.profit < 0 ? "adm-negative" : "adm-positive"}>{formatMoney(item.profit)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
        <div className="adm-card">
          <div className="adm-card__head"><div className="adm-card__title">Gastos por categoría</div></div>
          {stats.expensesByCategory.length === 0 ? <div className="adm-empty"><p>Sin gastos en el rango.</p></div> : (
            <div style={{ display: "grid", gap: 10 }}>
              {stats.expensesByCategory.map(([category, total]) => (
                <div key={category} className="adm-order-line">
                  <span>{category}</span>
                  <strong>{formatMoney(total)}</strong>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="adm-card">
        <div className="adm-card__head">
          <div className="adm-card__title">Gastos del rango</div>
          <span className="adm-table__meta">{expenses.length} gastos</span>
        </div>
        <div className="adm-table-wrap" style={{ border: 0 }}>
          <table className="adm-table">
            <thead>
              <tr><th>Fecha</th><th>Categoría</th><th>Descripción</th><th>Monto</th><th></th></tr>
            </thead>
            <tbody>
              {expenses.length === 0 ? (
                <tr><td colSpan={5} className="adm-empty">Sin gastos registrados.</td></tr>
              ) : expenses.map((expense) => (
                <tr key={expense.id}>
                  <td>{formatExpenseDate(expense.expense_date)}</td>
                  <td><span className="adm-badge adm-badge--purple">{expense.expense_categories?.name || "Sin categoría"}</span></td>
                  <td>{expense.description || "—"}</td>
                  <td className="adm-money">{formatMoney(expense.amount)}</td>
                  <td>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => removeExpense(expense)}>
                      <Trash2 size={12} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <form className="adm-card" onSubmit={addExpense}>
        <div className="adm-card__head">
          <div className="adm-card__title">Registrar gasto</div>
          <button type="submit" className="adm-btn adm-btn--sm" disabled={saving}>
            <Plus size={13} /> {saving ? "Guardando..." : "Agregar gasto"}
          </button>
        </div>
        <div className="adm-form">
          <div className="adm-form__row">
            <div className="adm-field">
              <label className="adm-label">Fecha</label>
              <input className="adm-input" type="date" value={form.expense_date} onChange={(event) => setForm((prev) => ({ ...prev, expense_date: event.target.value }))} />
            </div>
            <div className="adm-field">
              <label className="adm-label">Categoría</label>
              <select className="adm-select" value={form.category_id} onChange={(event) => setForm((prev) => ({ ...prev, category_id: event.target.value }))}>
                <option value="">Sin categoría</option>
                {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
              </select>
            </div>
            <div className="adm-field">
              <label className="adm-label">Monto USD *</label>
              <input className="adm-input" type="number" step="0.01" min="0.01" value={form.amount} onChange={(event) => setForm((prev) => ({ ...prev, amount: event.target.value }))} />
            </div>
          </div>
          <div className="adm-form__row">
            <div className="adm-field">
              <label className="adm-label">Descripción</label>
              <input className="adm-input" value={form.description} onChange={(event) => setForm((prev) => ({ ...prev, description: event.target.value }))} placeholder="Ej: publicidad Instagram" />
            </div>
            <div className="adm-field">
              <label className="adm-label">Nota</label>
              <input className="adm-input" value={form.notes} onChange={(event) => setForm((prev) => ({ ...prev, notes: event.target.value }))} />
            </div>
          </div>
        </div>
      </form>
    </>
  );
}
