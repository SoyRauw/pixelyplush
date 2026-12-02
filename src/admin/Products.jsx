import { useEffect, useMemo, useRef, useState } from "react";
import { Edit2, Package, Plus, Search, Star, Upload, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { compressImage, getMainImage } from "../lib/images";
import { formatMoney } from "../lib/format";

const EMPTY_FORM = {
  name: "",
  slug: "",
  description: "",
  price: "",
  stock: "",
  size_cm: "",
  pokedex_number: "",
  types: "",
  featured: false,
  active: true,
  low_stock_threshold: 2,
  seo_title: "",
  seo_description: "",
  images: [],
  main_image_index: 0,
  model_3d_url: "",
};

const slugify = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export default function Products() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [drawer, setDrawer] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const imageInput = useRef(null);
  const modelInput = useRef(null);

  const load = async () => {
    setLoading(true);
    const { data, error: fetchError } = await supabase
      .from("plushies")
      .select("*")
      .order("name", { ascending: true });
    if (fetchError) setError("No se pudieron cargar los productos.");
    else setProducts(data || []);
    setLoading(false);
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return products.filter((product) => {
      if (filter === "active" && !product.active) return false;
      if (filter === "archived" && product.active) return false;
      if (filter === "low" && Number(product.stock) > Number(product.low_stock_threshold || 2)) return false;
      if (!term) return true;
      return `${product.name} ${product.slug} ${(product.types || []).join(" ")}`.toLowerCase().includes(term);
    });
  }, [products, search, filter]);

  const openNew = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setMessage("");
    setError("");
    setDrawer(true);
  };

  const openEdit = (product) => {
    setEditingId(product.id);
    setForm({
      name: product.name || "",
      slug: product.slug || "",
      description: product.description || "",
      price: product.price ?? "",
      stock: product.stock ?? "",
      size_cm: product.size_cm ?? "",
      pokedex_number: product.pokedex_number ?? "",
      types: (product.types || []).join(", "),
      featured: Boolean(product.featured),
      active: product.active !== false,
      low_stock_threshold: product.low_stock_threshold ?? 2,
      seo_title: product.seo_title || "",
      seo_description: product.seo_description || "",
      images: Array.isArray(product.images) ? product.images : [],
      main_image_index: product.main_image_index ?? 0,
      model_3d_url: product.model_3d_url || "",
    });
    setMessage("");
    setError("");
    setDrawer(true);
  };

  const update = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const uploadImages = async (files) => {
    const list = Array.from(files || []);
    if (list.length === 0) return;
    setUploading(true);
    setError("");
    try {
      const urls = [];
      for (const file of list) {
        if (file.size > 5 * 1024 * 1024) throw new Error(`${file.name} pesa más de 5MB.`);
        const compressed = await compressImage(file);
        const safeName = slugify(form.name || "producto") || "producto";
        const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${safeName}.webp`;
        const { error: uploadError } = await supabase.storage.from("products").upload(fileName, compressed, {
          cacheControl: "3600",
          upsert: false,
        });
        if (uploadError) throw uploadError;
        const { data } = supabase.storage.from("products").getPublicUrl(fileName);
        urls.push(data.publicUrl);
      }
      setForm((prev) => ({
        ...prev,
        images: [...prev.images, ...urls],
        main_image_index: prev.images.length === 0 ? 0 : prev.main_image_index,
      }));
      setMessage(`${urls.length} imagen(es) subida(s).`);
    } catch (uploadError) {
      setError(uploadError.message || "No se pudieron subir las imágenes.");
    } finally {
      setUploading(false);
      if (imageInput.current) imageInput.current.value = "";
    }
  };

  const uploadModel = async (file) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".glb")) {
      setError("El modelo debe ser un archivo .glb.");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setError("El modelo no puede pesar más de 10MB. Optimízalo antes de subirlo.");
      return;
    }
    setUploading(true);
    setError("");
    try {
      const fileName = `${Date.now()}_3d_${slugify(form.name || "producto")}.glb`;
      const { error: uploadError } = await supabase.storage.from("models3d").upload(fileName, file, {
        cacheControl: "3600",
        upsert: false,
        contentType: "model/gltf-binary",
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("models3d").getPublicUrl(fileName);
      setForm((prev) => ({ ...prev, model_3d_url: data.publicUrl }));
      setMessage("Modelo 3D subido.");
    } catch (uploadError) {
      setError(uploadError.message || "No se pudo subir el modelo 3D.");
    } finally {
      setUploading(false);
      if (modelInput.current) modelInput.current.value = "";
    }
  };

  const removeImage = (index) => {
    setForm((prev) => {
      const images = prev.images.filter((_, i) => i !== index);
      const main = Math.min(prev.main_image_index, Math.max(0, images.length - 1));
      return { ...prev, images, main_image_index: main };
    });
  };

  const setMainImage = (index) => setForm((prev) => ({ ...prev, main_image_index: index }));

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!form.name.trim() || form.price === "" || form.stock === "") {
      setError("Nombre, precio y stock son obligatorios.");
      return;
    }
    if (form.images.length === 0) {
      setError("Agrega al menos una imagen.");
      return;
    }

    setSaving(true);
    const price = Number(form.price);
    const stock = Number(form.stock);
    const slug = (form.slug.trim() || `${slugify(form.name)}${form.size_cm ? `-${form.size_cm}cm` : ""}`).replace(/^-+|-+$/g, "");
    const payload = {
      name: form.name.trim(),
      slug,
      description: form.description.trim(),
      price,
      price_text: `$${price.toFixed(2)}`,
      stock,
      size_cm: form.size_cm ? Number(form.size_cm) : null,
      pokedex_number: form.pokedex_number ? Number(form.pokedex_number) : null,
      types: form.types
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
      featured: form.featured,
      active: form.active,
      low_stock_threshold: Number(form.low_stock_threshold) || 2,
      seo_title: form.seo_title.trim() || null,
      seo_description: form.seo_description.trim() || null,
      images: form.images,
      main_image_index: Math.max(0, Math.min(Number(form.main_image_index) || 0, form.images.length - 1)),
      model_3d_url: form.model_3d_url || null,
      image: form.images[0] || null,
    };

    const query = editingId
      ? supabase.from("plushies").update(payload).eq("id", editingId)
      : supabase.from("plushies").insert([payload]);

    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) {
      setError(
        saveError.code === "23505"
          ? "Ese slug ya existe. Cambia el nombre o el slug."
          : saveError.message
      );
      return;
    }
    setMessage(editingId ? "Producto actualizado." : "Producto creado.");
    setDrawer(false);
    await load();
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

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Productos</h1>
          <p>Catálogo, precios, fotos, modelos 3D y publicación en la tienda.</p>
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
            <div style={{ position: "relative", flex: "1 1 260px" }}>
              <Search size={14} style={{ position: "absolute", left: 10, top: 12, color: "var(--adm-muted)" }} />
              <input
                className="adm-search"
                style={{ paddingLeft: 30, width: "100%" }}
                placeholder="Buscar producto, slug o tipo..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>
            <select className="adm-select" style={{ width: 170 }} value={filter} onChange={(event) => setFilter(event.target.value)}>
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
                  <th>Precio</th>
                  <th>Stock</th>
                  <th>3D</th>
                  <th>Estado</th>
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
                          <div className="adm-table__meta">{product.slug}</div>
                        </div>
                      </div>
                    </td>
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {drawer && (
        <>
          <div className="adm-drawer-overlay" onClick={() => setDrawer(false)} aria-hidden="true" />
          <aside className="adm-drawer" role="dialog" aria-modal="true" aria-label={editingId ? "Editar producto" : "Nuevo producto"}>
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
              <div className="adm-drawer__head">
                <div>
                  <div className="adm-table__meta">{editingId ? "Editar" : "Nuevo"}</div>
                  <h2>{editingId ? form.name || "Producto" : "Nuevo producto"}</h2>
                </div>
                <button type="button" className="adm-icon-btn" onClick={() => setDrawer(false)} aria-label="Cerrar">
                  <X size={16} />
                </button>
              </div>

              <div className="adm-drawer__body">
                {message && <div className="adm-notice adm-notice--success">{message}</div>}
                {error && <div className="adm-notice adm-notice--error">{error}</div>}

                <div className="adm-card">
                  <div className="adm-card__title" style={{ marginBottom: 12 }}>Datos del producto</div>
                  <div className="adm-form">
                    <div className="adm-form__row">
                      <div className="adm-field">
                        <label className="adm-label">Nombre *</label>
                        <input className="adm-input" value={form.name} onChange={update("name")} placeholder="Pikachu" />
                      </div>
                      <div className="adm-field">
                        <label className="adm-label">Slug</label>
                        <input className="adm-input" value={form.slug} onChange={update("slug")} placeholder="pikachu-25cm" />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label className="adm-label">Descripción</label>
                      <textarea className="adm-textarea" value={form.description} onChange={update("description")} placeholder="Material, tamaño, cuidado..." />
                    </div>
                    <div className="adm-form__row">
                      <div className="adm-field">
                        <label className="adm-label">Precio USD *</label>
                        <input className="adm-input" type="number" step="0.01" min="0" value={form.price} onChange={update("price")} />
                      </div>
                      <div className="adm-field">
                        <label className="adm-label">Stock *</label>
                        <input className="adm-input" type="number" min="0" value={form.stock} onChange={update("stock")} />
                      </div>
                    </div>
                    <div className="adm-form__row">
                      <div className="adm-field">
                        <label className="adm-label">Tamaño (cm)</label>
                        <input className="adm-input" type="number" min="1" value={form.size_cm} onChange={update("size_cm")} />
                      </div>
                      <div className="adm-field">
                        <label className="adm-label">N.º Pokédex</label>
                        <input className="adm-input" type="number" min="1" value={form.pokedex_number} onChange={update("pokedex_number")} />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label className="adm-label">Tipos (separados por coma)</label>
                      <input className="adm-input" value={form.types} onChange={update("types")} placeholder="Eléctrico, Planta..." />
                    </div>
                    <div className="adm-form__row">
                      <div className="adm-field">
                        <label className="adm-label">Umbral de stock bajo</label>
                        <input className="adm-input" type="number" min="0" value={form.low_stock_threshold} onChange={update("low_stock_threshold")} />
                      </div>
                      <div className="adm-field" style={{ justifyContent: "end" }}>
                        <label className="adm-checkbox"><input type="checkbox" checked={form.featured} onChange={update("featured")} /> Destacado en la tienda</label>
                        <label className="adm-checkbox"><input type="checkbox" checked={form.active} onChange={update("active")} /> Publicado</label>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="adm-card">
                  <div className="adm-card__head">
                    <div className="adm-card__title">Imágenes</div>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => imageInput.current?.click()} disabled={uploading}>
                      <Upload size={12} /> Subir
                    </button>
                    <input ref={imageInput} type="file" accept="image/*" multiple hidden onChange={(event) => uploadImages(event.target.files)} />
                  </div>
                  {form.images.length === 0 ? (
                    <div className="adm-empty" style={{ padding: 20 }}>
                      <Package size={22} />
                      <p style={{ marginTop: 6 }}>Sin imágenes. Sube al menos una.</p>
                    </div>
                  ) : (
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                      {form.images.map((url, index) => (
                        <div key={`${url}-${index}`} style={{ position: "relative", width: 84, height: 84, border: index === Number(form.main_image_index) ? "2px solid var(--adm-accent)" : "1px solid var(--adm-border)", borderRadius: 9, padding: 4, background: "#fff" }}>
                          <img src={url} alt="" style={{ width: "100%", height: "100%", objectFit: "contain" }} />
                          <button type="button" onClick={() => setMainImage(index)} title="Imagen principal" style={{ position: "absolute", top: 2, left: 2, border: 0, background: "rgba(255,255,255,.9)", borderRadius: 5, width: 20, height: 20, display: "grid", placeItems: "center", color: index === Number(form.main_image_index) ? "#7c4fd1" : "#6b5a83" }}>
                            <Star size={11} fill={index === Number(form.main_image_index) ? "currentColor" : "none"} />
                          </button>
                          <button type="button" onClick={() => removeImage(index)} title="Quitar" style={{ position: "absolute", top: 2, right: 2, border: 0, background: "rgba(255,255,255,.9)", borderRadius: 5, width: 20, height: 20, display: "grid", placeItems: "center", color: "#be123c" }}>
                            <X size={11} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <p className="adm-table__meta" style={{ marginTop: 8 }}>La estrella marca la imagen principal. Máximo 5MB por imagen.</p>
                </div>

                <div className="adm-card">
                  <div className="adm-card__head">
                    <div className="adm-card__title">Modelo 3D</div>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => modelInput.current?.click()} disabled={uploading}>
                      <Upload size={12} /> Subir .glb
                    </button>
                    <input ref={modelInput} type="file" accept=".glb,model/gltf-binary" hidden onChange={(event) => uploadModel(event.target.files[0])} />
                  </div>
                  {form.model_3d_url ? (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 }}>
                      <span className="adm-badge adm-badge--purple">Modelo cargado</span>
                      <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setForm((prev) => ({ ...prev, model_3d_url: "" }))}>Quitar</button>
                    </div>
                  ) : (
                    <p className="adm-table__meta">Sin modelo 3D. Ideal para peluches con vista 3D/AR. Límite 10MB.</p>
                  )}
                </div>

                <div className="adm-card">
                  <div className="adm-card__title" style={{ marginBottom: 12 }}>SEO</div>
                  <div className="adm-form">
                    <div className="adm-field">
                      <label className="adm-label">Título SEO</label>
                      <input className="adm-input" value={form.seo_title} onChange={update("seo_title")} placeholder="Pikachu 25cm | Pixel & Plush" />
                    </div>
                    <div className="adm-field">
                      <label className="adm-label">Descripción SEO</label>
                      <textarea className="adm-textarea" value={form.seo_description} onChange={update("seo_description")} placeholder="Descripción corta para Google y redes." />
                    </div>
                  </div>
                </div>
              </div>

              <div className="adm-drawer__foot">
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setDrawer(false)}>Cancelar</button>
                <button type="submit" className="adm-btn" disabled={saving || uploading}>
                  {saving ? "Guardando..." : editingId ? "Guardar cambios" : "Crear producto"}
                </button>
              </div>
            </form>
          </aside>
        </>
      )}
    </>
  );
}
