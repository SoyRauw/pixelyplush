import { useEffect, useMemo, useRef, useState } from "react";
import { Edit2, FolderTree, Plus, Trash2, Upload, X } from "lucide-react";
import { supabase } from "../lib/supabase";
import { CATEGORY_KINDS, categoryKindLabel, fetchCategories, slugify, suggestSkuPrefix } from "../lib/categories";
import { compressImage } from "../lib/images";
import CategoryFieldBuilder from "./CategoryFieldBuilder";
import {
  fieldsForKind,
  getCategoryFields,
  normalizeFieldSchemaForSave,
  validateFieldSchema,
} from "../lib/categoryFields";
import {
  SITE_URL,
  categorySeoDescription,
  categorySeoTitle,
} from "../lib/seo";

const EMPTY = {
  name: "",
  slug: "",
  kind: "plush",
  description: "",
  image_url: "",
  sort_order: 0,
  active: true,
  sku_prefix: "PEL",
  field_schema: [],
  seo_title: "",
  seo_description: "",
};

const summarizeFields = (category) => {
  const fields = getCategoryFields(category);
  if (fields.length === 0) return "Sin datos extra";
  const labels = fields.map((field) => field.label);
  if (labels.length <= 3) return labels.join(" · ");
  return `${labels.slice(0, 3).join(" · ")} +${labels.length - 3}`;
};

export default function Categories() {
  const [categories, setCategories] = useState([]);
  const [counts, setCounts] = useState({});
  const [loading, setLoading] = useState(true);
  const [drawer, setDrawer] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const imageInput = useRef(null);

  const load = async () => {
    setLoading(true);
    setError("");
    try {
      const [categoryList, productRows] = await Promise.all([
        fetchCategories({ publicOnly: false }),
        supabase.from("plushies").select("id, category_id"),
      ]);
      if (productRows.error) throw productRows.error;
      const nextCounts = {};
      (productRows.data || []).forEach((product) => {
        if (!product.category_id) return;
        nextCounts[product.category_id] = (nextCounts[product.category_id] || 0) + 1;
      });
      setCategories(categoryList);
      setCounts(nextCounts);
    } catch {
      setError("No se pudieron cargar las categorías.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const sorted = useMemo(
    () => [...categories].sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name, "es")),
    [categories]
  );

  const previewSlug = form.slug || slugify(form.name) || "categoria";
  const previewCategory = {
    name: form.name || "Categoría",
    seo_title: form.seo_title,
    seo_description: form.seo_description,
    description: form.description,
  };
  const previewTitle = categorySeoTitle(previewCategory);
  const previewDescription = categorySeoDescription(previewCategory);

  const openNew = () => {
    setEditingId(null);
    setForm({
      ...EMPTY,
      sort_order: categories.length + 1,
      sku_prefix: suggestSkuPrefix("", "plush"),
      field_schema: fieldsForKind("plush"),
    });
    setError("");
    setMessage("");
    setDrawer(true);
  };

  const openEdit = (category) => {
    setEditingId(category.id);
    setForm({
      name: category.name || "",
      slug: category.slug || "",
      kind: category.kind || "other",
      description: category.description || "",
      image_url: category.image_url || "",
      sort_order: category.sort_order ?? 0,
      active: category.active !== false,
      sku_prefix: category.sku_prefix || suggestSkuPrefix(category.name, category.kind),
      field_schema: getCategoryFields(category),
      seo_title: category.seo_title || "",
      seo_description: category.seo_description || "",
    });
    setError("");
    setMessage("");
    setDrawer(true);
  };

  const update = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === "sku_prefix") {
        next.sku_prefix = String(value).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
      }
      if (field === "name" && !editingId && !prev.slug) next.slug = slugify(value);
      if (!editingId && (field === "name" || field === "kind")) {
        const previousSuggestion = suggestSkuPrefix(prev.name, prev.kind);
        if (!prev.sku_prefix || prev.sku_prefix === previousSuggestion) {
          next.sku_prefix = suggestSkuPrefix(
            field === "name" ? value : next.name,
            field === "kind" ? value : next.kind
          );
        }
      }
      if (field === "kind" && value !== prev.kind) {
        const previousPreset = fieldsForKind(prev.kind).map((item) => item.key);
        const currentKeys = (prev.field_schema || []).map((item) => item.key);
        const stillPreset =
          currentKeys.length === previousPreset.length &&
          previousPreset.every((key) => currentKeys.includes(key));
        if (stillPreset) next.field_schema = fieldsForKind(value);
      }
      return next;
    });
  };

  const uploadImage = async (file) => {
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("La imagen no puede pesar más de 5MB.");
      const compressed = await compressImage(file);
      const fileName = `categories/${Date.now()}_${Math.random().toString(36).slice(2, 7)}_${slugify(form.name) || "categoria"}.webp`;
      const { error: uploadError } = await supabase.storage.from("products").upload(fileName, compressed, {
        cacheControl: "3600",
        upsert: false,
      });
      if (uploadError) throw uploadError;
      const { data } = supabase.storage.from("products").getPublicUrl(fileName);
      setForm((prev) => ({ ...prev, image_url: data.publicUrl }));
    } catch (uploadError) {
      setError(uploadError.message || "No se pudo subir la imagen.");
    } finally {
      setUploading(false);
      if (imageInput.current) imageInput.current.value = "";
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");
    if (!form.name.trim()) {
      setError("El nombre es obligatorio.");
      return;
    }
    const prefix = String(form.sku_prefix || "").trim().toUpperCase();
    if (!/^[A-Z0-9]{2,6}$/.test(prefix)) {
      setError("El prefijo SKU debe tener entre 2 y 6 letras o números.");
      return;
    }
    const fieldError = validateFieldSchema(form.field_schema || []);
    if (fieldError) {
      setError(fieldError);
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      slug: (form.slug.trim() || slugify(form.name)).replace(/^-+|-+$/g, ""),
      kind: form.kind,
      description: form.description.trim() || null,
      image_url: form.image_url || null,
      sort_order: Number(form.sort_order) || 0,
      active: Boolean(form.active),
      sku_prefix: prefix,
      field_schema: normalizeFieldSchemaForSave(form.field_schema || []),
      seo_title: String(form.seo_title || "").trim() || null,
      seo_description: String(form.seo_description || "").trim() || null,
    };
    const query = editingId
      ? supabase.from("categories").update(payload).eq("id", editingId)
      : supabase.from("categories").insert([payload]);
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) {
      setError(
        saveError.code === "23505"
          ? "Ese slug o prefijo SKU ya existe. Usa otro."
          : saveError.message || "No se pudo guardar la categoría."
      );
      return;
    }
    setMessage(editingId ? "Categoría actualizada." : "Categoría creada.");
    setDrawer(false);
    await load();
  };

  const handleDelete = async (category) => {
    const count = counts[category.id] || 0;
    if (count > 0) {
      setError(`“${category.name}” tiene ${count} productos. Archívala o muévelos antes de borrarla.`);
      return;
    }
    if (!window.confirm(`¿Borrar la categoría “${category.name}”?`)) return;
    const { error: deleteError } = await supabase.from("categories").delete().eq("id", category.id);
    if (deleteError) {
      setError("No se pudo borrar la categoría.");
      return;
    }
    setMessage("Categoría borrada.");
    await load();
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Categorías</h1>
          <p>Organiza peluches, bolsos y coleccionables. Cada categoría define los datos que se piden al crear un producto.</p>
        </div>
        <button type="button" className="adm-btn" onClick={openNew}>
          <Plus size={14} /> Nueva categoría
        </button>
      </div>

      {message && <div className="adm-notice adm-notice--success">{message}</div>}
      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <div className="adm-card adm-card--flush">
        {loading ? (
          <div style={{ padding: 16 }}><div className="adm-skeleton" /></div>
        ) : sorted.length === 0 ? (
          <div className="adm-empty">
            <FolderTree size={22} />
            <h3>Sin categorías</h3>
            <p>Crea la primera para empezar a organizar el catálogo.</p>
          </div>
        ) : (
          <div className="adm-table-wrap" style={{ border: 0 }}>
            <table className="adm-table">
              <thead>
                <tr>
                  <th>Categoría</th>
                  <th>Tipo</th>
                  <th>Próximo SKU</th>
                  <th>Productos</th>
                  <th>Orden</th>
                  <th>Estado</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((category) => (
                  <tr key={category.id}>
                    <td>
                      <div className="adm-table__product">
                        {category.image_url ? (
                          <img src={category.image_url} alt="" className="adm-table__thumb" />
                        ) : (
                          <span className="adm-table__thumb adm-category-icon">
                            <FolderTree size={18} />
                          </span>
                        )}
                        <div>
                          <div className="adm-table__name">{category.name}</div>
                          <div className="adm-table__meta">/{category.slug}</div>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="adm-badge adm-badge--purple">{categoryKindLabel(category.kind)}</span>
                      <div className="adm-table__meta" style={{ marginTop: 4 }}>
                        {summarizeFields(category)}
                      </div>
                    </td>
                    <td>
                      <span className="adm-table__meta">
                        {category.sku_prefix || "GEN"}-{String(category.next_sku_seq || 1).padStart(4, "0")}
                      </span>
                    </td>
                    <td>{counts[category.id] || 0}</td>
                    <td>{category.sort_order}</td>
                    <td>
                      <span className={`adm-badge ${category.active ? "adm-badge--green" : "adm-badge--red"}`}>
                        {category.active ? "Activa" : "Archivada"}
                      </span>
                    </td>
                    <td>
                      <div className="adm-table__actions">
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => openEdit(category)}>
                          <Edit2 size={12} /> Editar
                        </button>
                        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => handleDelete(category)}>
                          <Trash2 size={12} />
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
          <aside className="adm-drawer" role="dialog" aria-modal="true" aria-label={editingId ? "Editar categoría" : "Nueva categoría"}>
            <form onSubmit={handleSave} style={{ display: "flex", flexDirection: "column", height: "100%" }}>
              <div className="adm-drawer__head">
                <div>
                  <div className="adm-table__meta">{editingId ? "Editar" : "Nueva"}</div>
                  <h2>{form.name || "Categoría"}</h2>
                </div>
                <button type="button" className="adm-icon-btn" onClick={() => setDrawer(false)} aria-label="Cerrar">
                  <X size={16} />
                </button>
              </div>

              <div className="adm-drawer__body">
                {error && <div className="adm-notice adm-notice--error">{error}</div>}
                <div className="adm-card">
                  <div className="adm-form">
                    <div className="adm-form__row">
                      <div className="adm-field">
                        <label className="adm-label">Nombre *</label>
                        <input className="adm-input" value={form.name} onChange={update("name")} placeholder="Bolsos" />
                      </div>
                      <div className="adm-field">
                        <label className="adm-label">Slug</label>
                        <input className="adm-input" value={form.slug} onChange={update("slug")} placeholder="bolsos" />
                      </div>
                    </div>
                    <div className="adm-form__row">
                      <div className="adm-field">
                        <label className="adm-label">Tipo</label>
                        <select className="adm-select" value={form.kind} onChange={update("kind")}>
                          {CATEGORY_KINDS.map((kind) => (
                            <option key={kind.value} value={kind.value}>{kind.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="adm-field">
                        <label className="adm-label">Prefijo SKU</label>
                        <input
                          className="adm-input"
                          value={form.sku_prefix}
                          onChange={update("sku_prefix")}
                          placeholder="PEL"
                          maxLength={6}
                        />
                        <span className="adm-table__meta">
                          Se usa para SKU automáticos. No renombra los existentes.
                        </span>
                      </div>
                    </div>
                    <div className="adm-form__row">
                      <div className="adm-field">
                        <label className="adm-label">Orden</label>
                        <input className="adm-input" type="number" min="0" value={form.sort_order} onChange={update("sort_order")} />
                      </div>
                      <div className="adm-field">
                        <label className="adm-label">Próximo SKU</label>
                        <input
                          className="adm-input"
                          readOnly
                          value={`${form.sku_prefix || "GEN"}-${String(
                            categories.find((category) => category.id === editingId)?.next_sku_seq || 1
                          ).padStart(4, "0")}`}
                        />
                      </div>
                    </div>
                    <div className="adm-field">
                      <label className="adm-label">Descripción</label>
                      <textarea className="adm-textarea" value={form.description} onChange={update("description")} placeholder="Texto corto para la categoría." />
                    </div>
                    <label className="adm-checkbox">
                      <input type="checkbox" checked={form.active} onChange={update("active")} />
                      Visible en la tienda
                    </label>
                  </div>
                </div>

                <div className="adm-card">
                  <CategoryFieldBuilder
                    value={form.field_schema || []}
                    kind={form.kind}
                    onChange={(fields) =>
                      setForm((prev) => ({ ...prev, field_schema: fields }))
                    }
                  />
                </div>

                <div className="adm-card">
                  <div className="adm-card__title" style={{ marginBottom: 14 }}>SEO de la categoría</div>
                  <div className="adm-form">
                    <div className="adm-field">
                      <label className="adm-label">Título SEO</label>
                      <input
                        className="adm-input"
                        value={form.seo_title}
                        onChange={update("seo_title")}
                        placeholder="Peluches Pokémon y geek en Venezuela | Pixel & Plush"
                      />
                      <span className="adm-table__meta">
                        {String(form.seo_title || "").length}/60 caracteres recomendados
                      </span>
                    </div>
                    <div className="adm-field">
                      <label className="adm-label">Descripción SEO</label>
                      <textarea
                        className="adm-textarea"
                        value={form.seo_description}
                        onChange={update("seo_description")}
                        placeholder="Describe la categoría para Google y redes."
                      />
                      <span className="adm-table__meta">
                        {String(form.seo_description || "").length}/160 caracteres recomendados
                      </span>
                    </div>
                    <div className="adm-seo-preview">
                      <span>{previewTitle}</span>
                      <strong>{previewDescription}</strong>
                      <small>
                        {SITE_URL.replace(/^https?:\/\//, "")}/categoria/{previewSlug}
                      </small>
                    </div>
                  </div>
                </div>

                <div className="adm-card">
                  <div className="adm-card__head">
                    <div className="adm-card__title">Imagen</div>
                    <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => imageInput.current?.click()} disabled={uploading}>
                      <Upload size={12} /> Subir
                    </button>
                    <input ref={imageInput} type="file" accept="image/*" hidden onChange={(event) => uploadImage(event.target.files[0])} />
                  </div>
                  {form.image_url ? (
                    <div className="adm-category-preview">
                      <img src={form.image_url} alt="" />
                      <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => setForm((prev) => ({ ...prev, image_url: "" }))}>
                        Quitar
                      </button>
                    </div>
                  ) : (
                    <p className="adm-table__meta">Opcional. Se usa en la tarjeta de categoría del home.</p>
                  )}
                </div>
              </div>

              <div className="adm-drawer__foot">
                <button type="button" className="adm-btn adm-btn--ghost" onClick={() => setDrawer(false)}>Cancelar</button>
                <button type="submit" className="adm-btn" disabled={saving || uploading}>
                  {saving ? "Guardando..." : editingId ? "Guardar cambios" : "Crear categoría"}
                </button>
              </div>
            </form>
          </aside>
        </>
      )}
    </>
  );
}
