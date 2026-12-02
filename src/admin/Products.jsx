import { useEffect, useMemo, useState } from "react";
import { Edit2, Plus, Search } from "lucide-react";
import { supabase } from "../lib/supabase";
import { getMainImage } from "../lib/images";
import { formatMoney } from "../lib/format";
import { fetchCategories } from "../lib/categories";
import ProductEditor from "./ProductEditor";

export default function Products({ userId }) {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [editorId, setEditorId] = useState(undefined);

  const load = async () => {
    setLoading(true);
    setError("");
    const [productResult, categoryResult] = await Promise.all([
      supabase.from("plushies").select("*").order("name", { ascending: true }),
      fetchCategories({ publicOnly: false }).catch(() => []),
    ]);
    if (productResult.error) setError("No se pudieron cargar los productos.");
    else setProducts(productResult.data || []);
    setCategories(categoryResult);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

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
      return `${product.name} ${product.slug} ${product.sku || ""} ${category?.name || ""} ${(product.types || []).join(" ")}`
        .toLowerCase()
        .includes(term);
    });
  }, [products, search, filter, categoryFilter, categoryMap]);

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
                placeholder="Buscar producto, SKU o categoría..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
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
        </div>

        {loading ? (
          <div style={{ padding: 16 }}><div className="adm-skeleton" /></div>
        ) : filtered.length === 0 ? (
          <div className="adm-empty"><h3>No hay productos</h3><p>Crea el primero con “Nuevo producto”.</p></div>
        ) : (
          <div className="adm-table-wrap" style={{ border: 0, borderRadius: 0 }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Producto</th>
                  <th>Categoría</th>
                  <th>Precio</th>
                  <th>Stock</th>
                  <th>3D</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((product) => {
                  const category = categoryMap.get(product.category_id);
                  return (
                    <tr key={product.id}>
                      <td>
                        <div className="adm-table__product">
                          <img src={getMainImage(product)} alt="" className="adm-table__thumb" />
                          <div>
                            <div className="adm-table__name">
                              {product.name} {product.size_cm ? `${product.size_cm}cm` : ""}
                            </div>
                            <div className="adm-table__meta">{product.sku || product.slug}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className="adm-badge adm-badge--purple">{category?.name || "Sin categoría"}</span></td>
                      <td className="adm-money">{formatMoney(product.price)}</td>
                      <td>
                        <span className={`adm-badge ${Number(product.stock) <= 0 ? "adm-badge--red" : Number(product.stock) <= Number(product.low_stock_threshold || 2) ? "adm-badge--amber" : "adm-badge--green"}`}>
                          {product.stock} uds
                        </span>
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
        )}
      </div>
    </>
  );
}
