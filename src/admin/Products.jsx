import { useEffect, useMemo, useState } from "react";
import {
  Archive,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Edit2,
  Plus,
  Search,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { getMainImage } from "../lib/images";
import { formatMoney } from "../lib/format";
import { fetchCategories } from "../lib/categories";
import ProductEditor from "./ProductEditor";
import BarcodeScanner from "../components/admin/BarcodeScanner";

const PAGE_SIZE = 20;

export default function Products({ userId }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [costs, setCosts] = useState(new Map());
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editorId, setEditorId] = useState(undefined);
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [page, setPage] = useState(1);
  const [stockDrafts, setStockDrafts] = useState({});
  const [savingStock, setSavingStock] = useState(null);
  const [scannerOpen, setScannerOpen] = useState(false);

  const load = async () => {
    setLoading(true);
    setError("");
    const [productResult, categoryResult, costResult] = await Promise.all([
      supabase.from("plushies").select("*").order("name", { ascending: true }),
      fetchCategories({ publicOnly: false }).catch(() => []),
      supabase.from("product_costs").select("*"),
    ]);
    if (productResult.error) setError("No se pudieron cargar los productos.");
    else setProducts(productResult.data || []);
    setCategories(categoryResult);
    setCosts(new Map((costResult.data || []).map((row) => [row.plushie_id, row])));
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    setPage(1);
    setSelectedIds(new Set());
  }, [search, filter, categoryFilter]);

  const categoryMap = useMemo(
    () => new Map(categories.map((category) => [category.id, category])),
    [categories]
  );

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      if (filter === "active" && !product.active) return false;
      if (filter === "archived" && product.active) return false;
      if (filter === "low" && Number(product.stock) > Number(product.low_stock_threshold || 2)) return false;
      if (categoryFilter !== "all" && product.category_id !== categoryFilter) return false;
      if (!term) return true;
      const category = categoryMap.get(product.category_id);
      return `${product.name} ${product.slug} ${product.sku || ""} ${product.barcode || ""} ${category?.name || ""} ${(product.types || []).join(" ")}`
        .toLowerCase()
        .includes(term);
    });
  }, [products, search, filter, categoryFilter, categoryMap]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const paginated = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const pageIds = paginated.map((product) => product.id);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));

  const toggleSelected = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePage = () => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) pageIds.forEach((id) => next.delete(id));
      else pageIds.forEach((id) => next.add(id));
      return next;
    });
  };

  const openNew = () => {
    if (categories.length === 0) {
      setError("Crea una categoría antes de agregar productos.");
      return;
    }
    setMessage("");
    setError("");
    setEditorId(null);
  };

  const openEdit = (product) => {
    setMessage("");
    setError("");
    setEditorId(product.id);
  };

  const toggleActive = async (product) => {
    const { error: updateError } = await supabase
      .from("plushies")
      .update({ active: !product.active })
      .eq("id", product.id);
    if (updateError) setError("No se pudo cambiar el estado.");
    else {
      setMessage(product.active ? "Producto archivado." : "Producto reactivado.");
      await load();
    }
  };

  const bulkActive = async (active) => {
    if (selectedIds.size === 0) return;
    const label = active ? "publicar" : "archivar";
    if (!window.confirm(`¿${active ? "Publicar" : "Archivar"} ${selectedIds.size} producto(s)?`)) return;
    const { error: updateError } = await supabase
      .from("plushies")
      .update({ active })
      .in("id", [...selectedIds]);
    if (updateError) {
      setError(`No se pudieron ${label}.`);
      return;
    }
    setMessage(`${selectedIds.size} producto(s) ${active ? "publicados" : "archivados"}.`);
    setSelectedIds(new Set());
    await load();
  };

  const duplicateProduct = async (product) => {
    setError("");
    setMessage("");
    const suffix = Date.now().toString(36).slice(-5);
    const copy = {
      name: `${product.name} (copia)`,
      slug: `${product.slug}-copia-${suffix}`,
      description: product.description,
      category_id: product.category_id,
      price: product.price,
      price_text: product.price_text,
      stock: 0,
      low_stock_threshold: product.low_stock_threshold || 2,
      featured: false,
      active: false,
      size_cm: product.size_cm,
      pokedex_number: product.pokedex_number,
      types: product.types || [],
      material: product.material,
      color: product.color,
      dimensions: product.dimensions,
      weight_grams: product.weight_grams,
      images: product.images || [],
      main_image_index: product.main_image_index || 0,
      model_3d_url: product.model_3d_url,
      seo_title: product.seo_title,
      seo_description: product.seo_description,
      image: product.image,
      sku: null,
      barcode: null,
    };
    const { data, error: insertError } = await supabase
      .from("plushies")
      .insert([copy])
      .select("id")
      .single();
    if (insertError) {
      setError(insertError.message || "No se pudo duplicar el producto.");
      return;
    }
    const cost = costs.get(product.id);
    if (cost) {
      await supabase.from("product_costs").insert([{
        plushie_id: data.id,
        cost: cost.cost,
        shipping_cost: cost.shipping_cost,
        freight_cost: cost.freight_cost,
        profit_margin: cost.profit_margin,
        wholesale_price: cost.wholesale_price,
        min_wholesale_qty: cost.min_wholesale_qty,
      }]);
    }
    setMessage("Producto duplicado. Quedó inactivo y con stock 0.");
    await load();
  };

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
      p_note: "Edición rápida desde la lista de productos",
    });
    setSavingStock(null);
    if (stockError) {
      setError(stockError.message || "No se pudo actualizar el stock.");
      return;
    }
    setProducts((prev) =>
      prev.map((item) => item.id === product.id ? { ...item, stock: data } : item)
    );
    setStockDrafts((prev) => {
      const nextDrafts = { ...prev };
      delete nextDrafts[product.id];
      return nextDrafts;
    });
    setMessage(`Stock de ${product.name} actualizado a ${data}.`);
  };

  if (editorId !== undefined) {
    return (
      <ProductEditor
        key={editorId || "new"}
        productId={editorId}
        userId={userId}
        categories={categories}
        onClose={() => setEditorId(undefined)}
        onSaved={() => {
          setEditorId(undefined);
          setMessage("Producto guardado.");
          load();
        }}
      />
    );
  }

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Productos</h1>
          <p>Catálogo, precios detal/mayor, costos, fotos, modelos 3D y publicación.</p>
        </div>
        <button type="button" className="adm-btn" onClick={openNew}>
          <Plus size={14} /> Nuevo producto
        </button>
      </div>

      {message && <div className="adm-notice adm-notice--success">{message}</div>}
      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <div className="adm-card adm-card--flush">
        <div style={{ padding: 16 }}>
          <div className="adm-filters" style={{ marginBottom: 0 }}>
            <div style={{ position: "relative", flex: "1 1 240px" }}>
              <Search size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--adm-muted)" }} />
              <input
                className="adm-search"
                style={{ paddingLeft: 30, width: "100%" }}
                placeholder="Buscar producto, SKU, barcode o categoría..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setScannerOpen(true)}>
              <Camera size={13} /> Escanear
            </button>
            <select className="adm-select" style={{ width: 160 }} value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)}>
              <option value="all">Todas las categorías</option>
              {categories.map((category) => (
                <option key={category.id} value={category.id}>{category.name}</option>
              ))}
            </select>
            <select className="adm-select" style={{ width: 150 }} value={filter} onChange={(event) => setFilter(event.target.value)}>
              <option value="all">Todos</option>
              <option value="active">Publicados</option>
              <option value="archived">Archivados</option>
              <option value="low">Stock bajo</option>
            </select>
            <span className="adm-table__meta">{filtered.length} productos</span>
          </div>

          {selectedIds.size > 0 && (
            <div className="adm-bulk-bar">
              <span>{selectedIds.size} seleccionado(s)</span>
              <button type="button" className="adm-btn adm-btn--sm" onClick={() => bulkActive(true)}>
                <Check size={12} /> Publicar
              </button>
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => bulkActive(false)}>
                <Archive size={12} /> Archivar
              </button>
              <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setSelectedIds(new Set())}>
                Limpiar
              </button>
            </div>
          )}
        </div>

        {loading ? (
          <div style={{ padding: 16 }}><div className="adm-skeleton" /></div>
        ) : filtered.length === 0 ? (
          <div className="adm-empty"><h3>No hay productos</h3><p>Crea el primero con “Nuevo producto”.</p></div>
        ) : (
          <>
            <div className="adm-table-wrap" style={{ border: 0, borderRadius: 0 }}>
              <table className="adm-table">
                <thead>
                  <tr>
                    <th style={{ width: 36 }}>
                      <input type="checkbox" checked={allPageSelected} onChange={togglePage} aria-label="Seleccionar página" />
                    </th>
                    <th>Producto</th>
                    <th>Categoría</th>
                    <th>Precio / margen</th>
                    <th>Stock</th>
                    <th>3D</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {paginated.map((product) => {
                    const category = categoryMap.get(product.category_id);
                    const cost = costs.get(product.id);
                    const landed = cost
                      ? (Number(cost.cost) || 0) + (Number(cost.shipping_cost) || 0) + (Number(cost.freight_cost) || 0)
                      : 0;
                    const margin = landed > 0 && Number(product.price) > 0
                      ? ((Number(product.price) - landed) / landed) * 100
                      : null;
                    const draft = stockDrafts[product.id] ?? product.stock ?? 0;
                    return (
                      <tr key={product.id} className={selectedIds.has(product.id) ? "is-selected" : ""}>
                        <td>
                          <input type="checkbox" checked={selectedIds.has(product.id)} onChange={() => toggleSelected(product.id)} aria-label={`Seleccionar ${product.name}`} />
                        </td>
                        <td>
                          <div className="adm-table__product">
                            <img src={getMainImage(product)} alt="" className="adm-table__thumb" />
                            <div>
                              <div className="adm-table__name">
                                {product.name} {product.size_cm ? `${product.size_cm}cm` : ""}
                              </div>
                              <div className="adm-table__meta">
                                {product.sku || product.slug}
                                {product.barcode && product.barcode !== product.sku ? ` · ${product.barcode}` : ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td><span className="adm-badge adm-badge--purple">{category?.name || "Sin categoría"}</span></td>
                        <td>
                          <div className="adm-money">{formatMoney(product.price)}</div>
                          <div className={`adm-table__meta ${margin !== null && margin < 0 ? "adm-negative" : ""}`}>
                            {margin === null ? "Sin costo" : `Margen ${margin.toFixed(1)}%`}
                          </div>
                        </td>
                        <td>
                          <div className="adm-stock-edit">
                            <input
                              className="adm-input adm-input--stock"
                              type="number"
                              min="0"
                              value={draft}
                              onChange={(event) => setStockDrafts((prev) => ({ ...prev, [product.id]: event.target.value }))}
                              aria-label={`Stock de ${product.name}`}
                            />
                            <button
                              type="button"
                              className="adm-icon-btn"
                              onClick={() => saveQuickStock(product)}
                              disabled={savingStock === product.id || Number(draft) === Number(product.stock)}
                              title="Guardar stock"
                            >
                              {savingStock === product.id ? "..." : <Check size={13} />}
                            </button>
                          </div>
                        </td>
                        <td>{product.model_3d_url ? <span className="adm-badge adm-badge--purple">3D</span> : <span className="adm-table__meta">—</span>}</td>
                        <td>
                          <span className={`adm-badge ${product.active ? "adm-badge--green" : "adm-badge--red"}`}>
                            {product.active ? "Publicado" : "Archivado"}
                          </span>
                        </td>
                        <td>
                          <div className="adm-table__actions">
                            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openEdit(product)}>
                              <Edit2 size={12} /> Editar
                            </button>
                            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => duplicateProduct(product)} title="Duplicar producto">
                              <Copy size={12} />
                            </button>
                            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => toggleActive(product)}>
                              {product.active ? "Archivar" : "Publicar"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="adm-pagination">
              <span>{filtered.length} productos · página {currentPage} de {totalPages}</span>
              <div>
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={currentPage <= 1}>
                  <ChevronLeft size={13} /> Anterior
                </button>
                <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages}>
                  Siguiente <ChevronRight size={13} />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {scannerOpen && (
        <BarcodeScanner
          title="Escanear producto"
          onResult={(code) => setSearch(code)}
          onClose={() => setScannerOpen(false)}
        />
      )}
    </>
  );
}
