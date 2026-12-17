import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Check,
  Package,
  Save,
  Star,
  Upload,
  X,
} from "lucide-react";
import { supabase } from "../lib/supabase";
import { compressImage } from "../lib/images";
import { categoryKindLabel, slugify } from "../lib/categories";
import {
  clearProductDraft,
  loadProductDraft,
  productDraftHasContent,
  saveProductDraft,
} from "../lib/productDraft";
import { formatMoney } from "../lib/format";
import { useRate } from "../context/RateContext";
import {
  PRODUCT_FIELD_LIBRARY,
  getCategoryFields,
  isLibraryField,
} from "../lib/categoryFields";
import { SITE_URL, productSeoDescription, productSeoTitle } from "../lib/seo";

const EMPTY_FORM = {
  name: "",
  slug: "",
  sku: "",
  barcode: "",
  description: "",
  category_id: "",
  price: "",
  stock: "",
  low_stock_threshold: 2,
  featured: false,
  active: true,
  size_cm: "",
  pokedex_number: "",
  types: "",
  material: "",
  color: "",
  dimensions: "",
  weight_grams: "",
  attributes: {},
  images: [],
  main_image_index: 0,
  model_3d_url: "",
  seo_title: "",
  seo_description: "",
  wholesale_price: "",
  min_wholesale_qty: 0,
  cost: "",
  shipping_cost: "",
  freight_cost: "",
  profit_margin: 50,
};

const round2 = (value) => Math.round(Number(value) * 100) / 100;

const formFromProduct = (product, costs = {}) => ({
  name: product?.name || "",
  slug: product?.slug || "",
  sku: product?.sku || "",
  barcode: product?.barcode || "",
  description: product?.description || "",
  category_id: product?.category_id || "",
  price: product?.price ?? "",
  stock: product?.stock ?? "",
  low_stock_threshold: product?.low_stock_threshold ?? 2,
  featured: Boolean(product?.featured),
  active: product?.active !== false,
  size_cm: product?.size_cm ?? "",
  pokedex_number: product?.pokedex_number ?? "",
  types: (product?.types || []).join(", "),
  material: product?.material || "",
  color: product?.color || "",
  dimensions: product?.dimensions || "",
  weight_grams: product?.weight_grams ?? "",
  attributes: Object.fromEntries(
    Object.entries(product?.attributes || {}).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.join(", ") : value ?? "",
    ])
  ),
  images: Array.isArray(product?.images) ? product.images : [],
  main_image_index: product?.main_image_index ?? 0,
  model_3d_url: product?.model_3d_url || "",
  seo_title: product?.seo_title || "",
  seo_description: product?.seo_description || "",
  wholesale_price: costs?.wholesale_price ?? "",
  min_wholesale_qty: costs?.min_wholesale_qty ?? 0,
  cost: costs?.cost ?? "",
  shipping_cost: costs?.shipping_cost ?? "",
  freight_cost: costs?.freight_cost ?? "",
  profit_margin: costs?.profit_margin ?? 50,
});

export default function ProductEditor({ productId, userId, categories = [], onClose, onSaved }) {
  const { rate, formatBs } = useRate();
  const [form, setForm] = useState(EMPTY_FORM);
  const [currentId, setCurrentId] = useState(productId || null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("general");
  const [hydrated, setHydrated] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [draftSavedAt, setDraftSavedAt] = useState(null);
  const [pendingDraft, setPendingDraft] = useState(null);
  const imageInput = useRef(null);
  const modelInput = useRef(null);
  const dirtyRef = useRef(false);
  const priceTouchedRef = useRef(Boolean(productId));
  const formRef = useRef(form);
  const currentIdRef = useRef(currentId);
  const pendingDraftRef = useRef(pendingDraft);

  const selectedCategory = categories.find((category) => category.id === form.category_id);
  const fieldSchema = getCategoryFields(selectedCategory);
  const hasSchemaField = (key) => fieldSchema.some((field) => field.key === key);
  const seoPreviewProduct = { ...form, category: selectedCategory || null };
  const displaySku = currentId
    ? form.sku || "—"
    : selectedCategory
      ? `${selectedCategory.sku_prefix || "GEN"}-#### (automático)`
      : "Automático";

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setPendingDraft(null);
    setDraftSavedAt(null);
    setDirty(false);
    dirtyRef.current = false;
    priceTouchedRef.current = Boolean(productId);
    setCurrentId(productId || null);

    const draft = loadProductDraft(userId, productId);
    const draftIsBetter =
      draft &&
      productDraftHasContent(draft) &&
      (!productId || new Date(draft.savedAt).getTime() > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).getTime());

    if (!productId) {
      setForm({ ...EMPTY_FORM, category_id: categories[0]?.id || "" });
      setHydrated(true);
      setLoading(false);
      if (draftIsBetter) setPendingDraft(draft);
      return () => {
        active = false;
      };
    }

    Promise.all([
      supabase.from("plushies").select("*").eq("id", productId).maybeSingle(),
      supabase.from("product_costs").select("*").eq("plushie_id", productId).maybeSingle(),
    ])
      .then(([productResult, costResult]) => {
        if (!active) return;
        if (productResult.error || !productResult.data) {
          setError("No se pudo cargar el producto.");
          setLoading(false);
          return;
        }
        setForm(formFromProduct(productResult.data, costResult.data || {}));
        if (
          draftIsBetter &&
          new Date(draft.savedAt).getTime() > new Date(productResult.data.updated_at || 0).getTime()
        ) {
          setPendingDraft(draft);
        }
        setHydrated(true);
        setLoading(false);
      })
      .catch(() => {
        if (active) {
          setError("No se pudo cargar el producto.");
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [productId, userId, categories]);

  useEffect(() => {
    if (!hydrated || !dirty || pendingDraft) return undefined;
    const timer = window.setTimeout(() => {
      saveProductDraft(userId, currentId || null, form);
      setDraftSavedAt(new Date());
    }, 700);
    return () => window.clearTimeout(timer);
  }, [form, hydrated, dirty, pendingDraft, userId, currentId]);

  useEffect(() => {
    formRef.current = form;
  }, [form]);

  useEffect(() => {
    currentIdRef.current = currentId;
  }, [currentId]);

  useEffect(() => {
    pendingDraftRef.current = pendingDraft;
  }, [pendingDraft]);

  useEffect(
    () => () => {
      if (dirtyRef.current && !pendingDraftRef.current) {
        saveProductDraft(userId, currentIdRef.current, formRef.current);
      }
    },
    [userId]
  );

  const markDirty = () => {
    setDirty(true);
  };

  useEffect(() => {
    dirtyRef.current = dirty;
  }, [dirty]);

  const update = (field) => (event) => {
    const value = event.target.type === "checkbox" ? event.target.checked : event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    markDirty();
  };

  const getSchemaFieldValue = (field) => {
    if (isLibraryField(field.key)) return form[field.key] ?? "";
    return form.attributes?.[field.key] ?? "";
  };

  const updateSchemaField = (field, value) => {
    if (isLibraryField(field.key)) {
      setForm((prev) => ({ ...prev, [field.key]: value }));
    } else {
      setForm((prev) => ({
        ...prev,
        attributes: { ...(prev.attributes || {}), [field.key]: value },
      }));
    }
    markDirty();
  };

  const pricing = useMemo(() => {
    const cost = Number(form.cost) || 0;
    const shipping = Number(form.shipping_cost) || 0;
    const freight = Number(form.freight_cost) || 0;
    const subtotal = cost + shipping + freight;
    const margin = Number(form.profit_margin) || 0;
    return {
      subtotal,
      profit: subtotal * (margin / 100),
      recommended: subtotal * (1 + margin / 100),
    };
  }, [form.cost, form.shipping_cost, form.freight_cost, form.profit_margin]);

  const finalPrice = Number(form.price) || 0;
  const realMargin =
    pricing.subtotal > 0 && finalPrice > 0
      ? ((finalPrice - pricing.subtotal) / pricing.subtotal) * 100
      : null;

  const handleCostChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      const subtotal =
        (Number(field === "cost" ? value : next.cost) || 0) +
        (Number(field === "shipping_cost" ? value : next.shipping_cost) || 0) +
        (Number(field === "freight_cost" ? value : next.freight_cost) || 0);
      if (subtotal > 0) {
        if (!currentId && !priceTouchedRef.current) {
          next.price = String(round2(subtotal * (1 + (Number(next.profit_margin) || 0) / 100)));
        } else {
          const price = Number(next.price);
          if (Number.isFinite(price) && price > 0) {
            next.profit_margin = String(round2(((price - subtotal) / subtotal) * 100));
          }
        }
      }
      return next;
    });
    markDirty();
  };

  const handleMarginChange = (value) => {
    setForm((prev) => {
      const next = { ...prev, profit_margin: value };
      const subtotal =
        (Number(next.cost) || 0) +
        (Number(next.shipping_cost) || 0) +
        (Number(next.freight_cost) || 0);
      if (subtotal > 0 && Number.isFinite(Number(value))) {
        next.price = String(round2(subtotal * (1 + Number(value) / 100)));
      }
      return next;
    });
    priceTouchedRef.current = false;
    markDirty();
  };

  const handlePriceChange = (value) => {
    priceTouchedRef.current = true;
    setForm((prev) => {
      const next = { ...prev, price: value };
      const subtotal =
        (Number(next.cost) || 0) +
        (Number(next.shipping_cost) || 0) +
        (Number(next.freight_cost) || 0);
      const price = Number(value);
      if (subtotal > 0 && Number.isFinite(price) && price > 0) {
        next.profit_margin = String(round2(((price - subtotal) / subtotal) * 100));
      }
      return next;
    });
    markDirty();
  };

  const applyRecommendedPrice = () => {
    if (pricing.subtotal <= 0) return;
    setForm((prev) => ({ ...prev, price: String(round2(pricing.recommended)) }));
    priceTouchedRef.current = true;
    markDirty();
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
      markDirty();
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
      markDirty();
    } catch (uploadError) {
      setError(uploadError.message || "No se pudo subir el modelo 3D.");
    } finally {
      setUploading(false);
      if (modelInput.current) modelInput.current.value = "";
    }
  };

  const removeImage = (index) => {
    setForm((prev) => {
      const images = prev.images.filter((_, itemIndex) => itemIndex !== index);
      const main = Math.min(prev.main_image_index, Math.max(0, images.length - 1));
      return { ...prev, images, main_image_index: main };
    });
    markDirty();
  };

  const setMainImage = (index) => {
    setForm((prev) => ({ ...prev, main_image_index: index }));
    markDirty();
  };

  const restoreDraft = () => {
    if (!pendingDraft) return;
    setForm((prev) => ({
      ...EMPTY_FORM,
      ...pendingDraft.form,
      sku: prev.sku || pendingDraft.form.sku || "",
    }));
    setPendingDraft(null);
    setDraftSavedAt(new Date(pendingDraft.savedAt));
    setDirty(true);
    dirtyRef.current = true;
  };

  const discardDraft = () => {
    clearProductDraft(userId, currentId || null);
    clearProductDraft(userId, productId || null);
    setPendingDraft(null);
    setDraftSavedAt(null);
    setDirty(false);
    dirtyRef.current = false;
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setError("");
    if (!form.name.trim()) {
      setError("El nombre es obligatorio.");
      setTab("general");
      return;
    }
    if (!form.category_id) {
      setError("Selecciona una categoría.");
      setTab("general");
      return;
    }
    if (form.price === "" || Number(form.price) < 0) {
      setError("El precio de detal es obligatorio.");
      setTab("pricing");
      return;
    }
    if (form.stock === "" || Number(form.stock) < 0) {
      setError("El stock es obligatorio.");
      setTab("inventory");
      return;
    }
    if (form.images.length === 0) {
      setError("Agrega al menos una imagen.");
      setTab("media");
      return;
    }

    setSaving(true);
    const price = Number(form.price);
    const slugBase = form.slug.trim() || slugify(form.name);
    const slug = (
      hasSchemaField("size_cm") && Number(form.size_cm) > 0
        ? `${slugBase}-${form.size_cm}cm`
        : slugBase
    ).replace(/^-+|-+$/g, "");

    const attributes = {};
    for (const field of fieldSchema) {
      if (isLibraryField(field.key)) continue;
      const raw = form.attributes?.[field.key];
      if (field.type === "list") {
        const list = String(raw ?? "")
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean);
        if (list.length > 0) attributes[field.key] = list;
      } else if (field.type === "number") {
        if (
          raw !== "" &&
          raw !== null &&
          raw !== undefined &&
          Number.isFinite(Number(raw))
        ) {
          attributes[field.key] = Number(raw);
        }
      } else {
        const text = String(raw ?? "").trim();
        if (text) attributes[field.key] = text;
      }
    }

    const payload = {
      name: form.name.trim(),
      slug,
      barcode: form.barcode.trim() || null,
      description: form.description.trim(),
      category_id: form.category_id,
      price,
      price_text: `$${price.toFixed(2)}`,
      stock: Number(form.stock),
      low_stock_threshold: Number(form.low_stock_threshold) || 2,
      featured: Boolean(form.featured),
      active: Boolean(form.active),
      size_cm:
        hasSchemaField("size_cm") && Number(form.size_cm) > 0
          ? Number(form.size_cm)
          : null,
      pokedex_number:
        hasSchemaField("pokedex_number") && Number(form.pokedex_number) > 0
          ? Number(form.pokedex_number)
          : null,
      types: hasSchemaField("types")
        ? String(form.types || "")
            .split(",")
            .map((item) => item.trim())
            .filter(Boolean)
        : [],
      material: hasSchemaField("material")
        ? String(form.material || "").trim() || null
        : null,
      color: hasSchemaField("color") ? String(form.color || "").trim() || null : null,
      dimensions: hasSchemaField("dimensions")
        ? String(form.dimensions || "").trim() || null
        : null,
      weight_grams:
        hasSchemaField("weight_grams") &&
        form.weight_grams !== "" &&
        form.weight_grams !== null &&
        form.weight_grams !== undefined &&
        Number.isFinite(Number(form.weight_grams))
          ? Number(form.weight_grams)
          : null,
      attributes,
      images: form.images,
      main_image_index: Math.max(0, Math.min(Number(form.main_image_index) || 0, form.images.length - 1)),
      model_3d_url: form.model_3d_url || null,
      image: form.images[Math.max(0, Math.min(Number(form.main_image_index) || 0, form.images.length - 1))] || form.images[0] || null,
      seo_title: form.seo_title.trim() || null,
      seo_description: form.seo_description.trim() || null,
    };

    let savedId = currentId;
    const productQuery = savedId
      ? supabase.from("plushies").update(payload).eq("id", savedId)
      : supabase.from("plushies").insert([payload]).select("id, sku, barcode").single();
    const { data: savedProduct, error: saveError } = await productQuery;

    if (saveError) {
      setSaving(false);
      setError(
        saveError.code === "23505"
          ? "Ese slug o código de barras ya existe. Cambia uno de los dos."
          : saveError.message || "No se pudo guardar el producto."
      );
      return;
    }

    if (!savedId) {
      savedId = savedProduct.id;
      setCurrentId(savedId);
      if (savedProduct.sku) {
        setForm((prev) => ({ ...prev, sku: savedProduct.sku, barcode: savedProduct.barcode || prev.barcode }));
      }
      clearProductDraft(userId, null);
    }

    const costPayload = {
      plushie_id: savedId,
      cost: form.cost === "" ? null : Number(form.cost),
      shipping_cost: form.shipping_cost === "" ? null : Number(form.shipping_cost),
      freight_cost: form.freight_cost === "" ? null : Number(form.freight_cost),
      profit_margin: form.profit_margin === "" ? null : Number(form.profit_margin),
      wholesale_price: form.wholesale_price === "" ? null : Number(form.wholesale_price),
      min_wholesale_qty: Number(form.min_wholesale_qty) || 0,
    };
    const { error: costError } = await supabase
      .from("product_costs")
      .upsert(costPayload, { onConflict: "plushie_id" });

    setSaving(false);
    if (costError) {
      setError("Producto guardado, pero no se pudieron guardar costos ni precio al mayor. Reintenta.");
      return;
    }

    clearProductDraft(userId, savedId);
    setDraftSavedAt(null);
    setDirty(false);
    dirtyRef.current = false;
    onSaved(savedId);
  };

  if (loading) {
    return (
      <div className="adm-card" style={{ padding: 20 }}>
        <div className="adm-skeleton" />
      </div>
    );
  }

  return (
    <div className="adm-editor">
      <div className="adm-editor__head">
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={onClose}>
          <ArrowLeft size={13} /> Volver
        </button>
        <div className="adm-editor__title">
          <div className="adm-table__meta">{currentId ? "Editar producto" : "Nuevo producto"}</div>
          <h1>{form.name || "Producto sin nombre"}</h1>
        </div>
        <div className="adm-editor__actions">
          <button type="button" className="adm-btn adm-btn--ghost" onClick={onClose}>Cerrar</button>
          <button type="button" className="adm-btn" onClick={handleSave} disabled={saving || uploading}>
            <Save size={14} /> {saving ? "Guardando..." : "Guardar producto"}
          </button>
        </div>
      </div>

      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      {pendingDraft && (
        <div className="adm-draft-notice">
          <div>
            <strong>Hay un borrador sin guardar.</strong>
            <span>Guardado el {new Date(pendingDraft.savedAt).toLocaleString("es-VE")}.</span>
          </div>
          <div className="adm-draft-notice__actions">
            <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={discardDraft}>
              Descartar
            </button>
            <button type="button" className="adm-btn adm-btn--sm" onClick={restoreDraft}>
              <Check size={12} /> Restaurar
            </button>
          </div>
        </div>
      )}

      <div className="adm-tabs">
        {[
          ["general", "General"],
          ["pricing", "Precios"],
          ["inventory", "Inventario"],
          ["media", "Fotos y 3D"],
          ["seo", "SEO"],
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`adm-tab${tab === id ? " is-active" : ""}`}
            onClick={() => setTab(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <form className="adm-editor__body" onSubmit={handleSave}>
        {tab === "general" && (
          <div className="adm-card">
            <div className="adm-card__title" style={{ marginBottom: 14 }}>Datos del producto</div>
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
              <div className="adm-form__row">
                <div className="adm-field">
                  <label className="adm-label">SKU</label>
                  <input className="adm-input" value={displaySku} readOnly />
                  <span className="adm-table__meta">
                    Se genera automáticamente al guardar según la categoría.
                  </span>
                </div>
                <div className="adm-field">
                  <label className="adm-label">Código de barras</label>
                  <div style={{ display: "flex", gap: 6 }}>
                    <input
                      className="adm-input"
                      value={form.barcode}
                      onChange={update("barcode")}
                      placeholder="Se usa el SKU si se deja vacío"
                    />
                    <button
                      type="button"
                      className="adm-btn adm-btn--ghost adm-btn--sm"
                      onClick={() => {
                        setForm((prev) => ({ ...prev, barcode: prev.sku || "" }));
                        markDirty();
                      }}
                      disabled={!form.sku}
                    >
                      Usar SKU
                    </button>
                  </div>
                </div>
              </div>
              <div className="adm-field">
                <label className="adm-label">Categoría *</label>
                <select className="adm-select" value={form.category_id} onChange={update("category_id")}>
                  <option value="">Selecciona una categoría</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name} · {categoryKindLabel(category.kind)}
                    </option>
                  ))}
                </select>
              </div>
              <div className="adm-field">
                <label className="adm-label">Descripción</label>
                <textarea className="adm-textarea" value={form.description} onChange={update("description")} placeholder="Material, medidas, cuidado..." />
              </div>
              <div className="adm-form__row">
                <label className="adm-checkbox">
                  <input type="checkbox" checked={form.featured} onChange={update("featured")} /> Destacado en la tienda
                </label>
                <label className="adm-checkbox">
                  <input type="checkbox" checked={form.active} onChange={update("active")} /> Publicado
                </label>
              </div>

              {fieldSchema.length > 0 ? (
                <div className="adm-schema-fields">
                  <div className="adm-label" style={{ marginBottom: 8 }}>
                    Datos de la categoría
                  </div>
                  <div className="adm-form__grid">
                    {fieldSchema.map((field) => {
                      const libraryDef = PRODUCT_FIELD_LIBRARY.find(
                        (item) => item.key === field.key
                      );
                      const value = getSchemaFieldValue(field);
                      const isNumber = field.type === "number";
                      const placeholder =
                        libraryDef?.placeholder ||
                        (field.type === "list"
                          ? "Valor 1, Valor 2..."
                          : field.unit
                            ? `Ej. 10 ${field.unit}`
                            : "Escribe un valor");
                      return (
                        <div className="adm-field" key={field.key}>
                          <label className="adm-label">
                            {field.label}
                            {field.unit ? ` (${field.unit})` : ""}
                          </label>
                          <input
                            className="adm-input"
                            type={isNumber ? "number" : "text"}
                            min={
                              isNumber
                                ? field.key === "weight_grams"
                                  ? 0
                                  : 1
                                : undefined
                            }
                            step={
                              isNumber
                                ? isLibraryField(field.key)
                                  ? 1
                                  : "any"
                                : undefined
                            }
                            value={value}
                            onChange={(event) =>
                              updateSchemaField(field, event.target.value)
                            }
                            placeholder={placeholder}
                          />
                          {field.type === "list" && (
                            <span className="adm-table__meta">
                              Separa los valores con coma.
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <p className="adm-table__meta">
                  Esta categoría no pide datos adicionales. Puedes configurarlos en Categorías.
                </p>
              )}
            </div>
          </div>
        )}

        {tab === "pricing" && (
          <>
            <div className="adm-card">
              <div className="adm-card__title" style={{ marginBottom: 14 }}>Precios de venta</div>
              <div className="adm-form">
                <div className="adm-form__row">
                  <div className="adm-field">
                    <label className="adm-label">Precio detal (USD) *</label>
                    <input className="adm-input" type="number" step="0.01" min="0" value={form.price} onChange={(event) => handlePriceChange(event.target.value)} />
                    {realMargin !== null ? (
                      <span className="adm-table__meta">
                        Margen real: <strong>{realMargin.toFixed(2)}%</strong>
                        {rate > 0 && form.price !== "" ? ` · ${formatBs(Number(form.price) * rate)}` : ""}
                      </span>
                    ) : (
                      <span className="adm-table__meta">
                        Completa costo + envío + flete para calcular el margen.
                      </span>
                    )}
                  </div>
                  <div className="adm-field">
                    <label className="adm-label">Precio al mayor (USD)</label>
                    <input className="adm-input" type="number" step="0.01" min="0" value={form.wholesale_price} onChange={update("wholesale_price")} placeholder="Solo admin y POS" />
                  </div>
                  <div className="adm-field">
                    <label className="adm-label">Cantidad mínima mayor</label>
                    <input className="adm-input" type="number" min="0" value={form.min_wholesale_qty} onChange={update("min_wholesale_qty")} placeholder="3" />
                  </div>
                </div>
                <p className="adm-table__meta">
                  El precio al mayor no se muestra en la tienda pública. Se aplica en POS cuando la cantidad alcanza el mínimo.
                </p>
              </div>
            </div>

            <div className="adm-card">
              <div className="adm-card__title" style={{ marginBottom: 14 }}>Calculadora de precios</div>
              <div className="adm-form__row">
                <div className="adm-field">
                  <label className="adm-label">Costo ($)</label>
                  <input className="adm-input" type="number" step="0.01" min="0" value={form.cost} onChange={(event) => handleCostChange("cost", event.target.value)} />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Envío + comisión ($)</label>
                  <input className="adm-input" type="number" step="0.01" min="0" value={form.shipping_cost} onChange={(event) => handleCostChange("shipping_cost", event.target.value)} />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Flete ($)</label>
                  <input className="adm-input" type="number" step="0.01" min="0" value={form.freight_cost} onChange={(event) => handleCostChange("freight_cost", event.target.value)} />
                </div>
                <div className="adm-field">
                  <label className="adm-label">% Ganancia</label>
                  <input className="adm-input" type="number" step="0.01" value={form.profit_margin} onChange={(event) => handleMarginChange(event.target.value)} />
                </div>
              </div>
              <div className="adm-pricing-grid">
                <div><span>Subtotal costo</span><strong>{formatMoney(pricing.subtotal)}</strong></div>
                <div><span>Ganancia</span><strong>{formatMoney(pricing.profit)}</strong></div>
                <div><span>Precio recomendado</span><strong>{formatMoney(pricing.recommended)}</strong></div>
                <div><span>Margen real</span><strong className={realMargin !== null && realMargin < 0 ? "is-negative" : ""}>{realMargin === null ? "—" : `${realMargin.toFixed(2)}%`}</strong></div>
                <div><span>Total en Bs</span><strong>{rate > 0 ? formatBs(finalPrice * rate) : "—"}</strong></div>
              </div>
              <div className="adm-actions" style={{ marginTop: 12 }}>
                <button
                  type="button"
                  className="adm-btn adm-btn--ghost adm-btn--sm"
                  onClick={applyRecommendedPrice}
                  disabled={pricing.subtotal <= 0}
                >
                  Usar precio recomendado
                </button>
              </div>
              <p className="adm-table__meta" style={{ marginTop: 10 }}>
                El precio final y el % de ganancia se recalculan entre sí. Los costos son privados.
              </p>
            </div>
          </>
        )}

        {tab === "inventory" && (
          <div className="adm-card">
            <div className="adm-card__title" style={{ marginBottom: 14 }}>Inventario</div>
            <div className="adm-form">
              <div className="adm-form__row">
                <div className="adm-field">
                  <label className="adm-label">Stock actual *</label>
                  <input className="adm-input" type="number" min="0" value={form.stock} onChange={update("stock")} />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Umbral de stock bajo</label>
                  <input className="adm-input" type="number" min="0" value={form.low_stock_threshold} onChange={update("low_stock_threshold")} />
                </div>
              </div>
              <p className="adm-table__meta">
                El stock se descuenta automáticamente al crear pedidos web, POS o cancelar con reposición.
              </p>
            </div>
          </div>
        )}

        {tab === "media" && (
          <>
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
                <div className="adm-image-grid">
                  {form.images.map((url, index) => (
                    <div key={`${url}-${index}`} className={`adm-image-tile${index === Number(form.main_image_index) ? " is-main" : ""}`}>
                      <img src={url} alt="" />
                      <button type="button" onClick={() => setMainImage(index)} title="Imagen principal">
                        <Star size={12} fill={index === Number(form.main_image_index) ? "currentColor" : "none"} />
                      </button>
                      <button type="button" onClick={() => removeImage(index)} title="Quitar">
                        <X size={12} />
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
                  <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={() => { setForm((prev) => ({ ...prev, model_3d_url: "" })); markDirty(); }}>
                    Quitar
                  </button>
                </div>
              ) : (
                <p className="adm-table__meta">Sin modelo 3D. Límite 10MB; ideal 3–4MB después de comprimir.</p>
              )}
            </div>
          </>
        )}

        {tab === "seo" && (
          <div className="adm-card">
            <div className="adm-card__title" style={{ marginBottom: 14 }}>SEO</div>
            <div className="adm-form">
              <div className="adm-field">
                <label className="adm-label">Título SEO</label>
                <input className="adm-input" value={form.seo_title} onChange={update("seo_title")} placeholder="Pikachu 25 cm | Pixel & Plush" />
                <span className="adm-table__meta">
                  {String(form.seo_title || "").length}/60 caracteres recomendados
                </span>
              </div>
              <div className="adm-field">
                <label className="adm-label">Descripción SEO</label>
                <textarea className="adm-textarea" value={form.seo_description} onChange={update("seo_description")} placeholder="Descripción corta para Google y redes." />
                <span className="adm-table__meta">
                  {String(form.seo_description || "").length}/160 caracteres recomendados
                </span>
              </div>
              <div className="adm-seo-preview">
                <span>{productSeoTitle(seoPreviewProduct)}</span>
                <strong>{productSeoDescription(seoPreviewProduct)}</strong>
                <small>
                  {SITE_URL.replace(/^https?:\/\//, "")}/producto/
                  {form.slug || slugify(form.name) || "producto"}
                </small>
              </div>
            </div>
          </div>
        )}

        <div className="adm-actions">
          <button type="button" className="adm-btn adm-btn--ghost" onClick={onClose}>Cerrar</button>
          <button type="submit" className="adm-btn" disabled={saving || uploading}>
            <Save size={14} /> {saving ? "Guardando..." : "Guardar producto"}
          </button>
        </div>
      </form>

      {draftSavedAt && dirty && (
        <div className="adm-draft-pill">
          <span><Check size={13} /> Borrador guardado · {draftSavedAt.toLocaleTimeString("es-VE", { hour: "2-digit", minute: "2-digit" })}</span>
          <button type="button" onClick={discardDraft}>Descartar</button>
        </div>
      )}
    </div>
  );
}
