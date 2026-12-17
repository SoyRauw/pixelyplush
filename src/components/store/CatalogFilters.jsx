import { useEffect, useMemo, useState } from "react";
import { SlidersHorizontal, X } from "lucide-react";

export const SIZE_FILTERS = [
  { key: "mini", label: "Mini", range: "≤ 25 cm", min: 0, max: 25 },
  { key: "medium", label: "Mediano", range: "26–45 cm", min: 26, max: 45 },
  { key: "large", label: "Grande", range: "46–60 cm", min: 46, max: 60 },
  { key: "xl", label: "XL", range: "61+ cm", min: 61, max: 999 },
];

export const SORT_OPTIONS = [
  { key: "featured", label: "Destacados" },
  { key: "price-asc", label: "Precio: menor a mayor" },
  { key: "price-desc", label: "Precio: mayor a menor" },
  { key: "name", label: "Nombre A–Z" },
  { key: "newest", label: "Más nuevos" },
];

const EMPTY = {
  cat: [],
  size: [],
  min: "",
  max: "",
  has3d: false,
  sort: "featured",
};

function arrayValue(value) {
  return value ? value.split(",").filter(Boolean) : [];
}

export function filtersFromParams(params) {
  return {
    cat: arrayValue(params.get("cat")),
    size: arrayValue(params.get("size")),
    min: params.get("min") || "",
    max: params.get("max") || "",
    has3d: params.get("has3d") === "1",
    sort: params.get("sort") || "featured",
  };
}

export function countActiveFilters(filters, query = "") {
  return (
    (query ? 1 : 0) +
    filters.cat.length +
    filters.size.length +
    (filters.min ? 1 : 0) +
    (filters.max ? 1 : 0) +
    (filters.has3d ? 1 : 0)
  );
}

export default function CatalogFilters({
  open,
  onClose,
  categories = [],
  products = [],
  value,
  onApply,
  hideCategories = false,
}) {
  const [draft, setDraft] = useState(EMPTY);
  const prices = useMemo(() => {
    const list = products.map((product) => Number(product.price) || 0).filter(Boolean);
    return {
      min: list.length ? Math.floor(Math.min(...list)) : 0,
      max: list.length ? Math.ceil(Math.max(...list)) : 0,
    };
  }, [products]);

  useEffect(() => {
    if (!open) return;
    setDraft({ ...EMPTY, ...value, cat: value?.cat || [], size: value?.size || [] });
  }, [open, value]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") onClose();
    };
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  const toggle = (field, item) => {
    setDraft((prev) => {
      const current = prev[field] || [];
      return {
        ...prev,
        [field]: current.includes(item)
          ? current.filter((valueItem) => valueItem !== item)
          : [...current, item],
      };
    });
  };

  const clear = () => setDraft({ ...EMPTY });

  return (
    <>
      <div className="arc-filter-overlay" onClick={onClose} aria-hidden="true" />
      <aside
        className="arc-filter-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Filtros del catálogo"
      >
        <div className="arc-filter-drawer__head">
          <div>
            <div className="arc-eyebrow">▶ Configurar búsqueda</div>
            <h2 className="arc-filter-drawer__title">Filtros</h2>
          </div>
          <button
            type="button"
            className="arc-icon-btn"
            onClick={onClose}
            aria-label="Cerrar filtros"
            data-sound="close"
          >
            <X size={18} />
          </button>
        </div>

        <div className="arc-filter-drawer__body">
          {!hideCategories && (
            <div className="arc-filter-block">
              <div className="arc-filter-block__title">Categorías</div>
              <div className="arc-filter-chips">
                {categories.map((category) => (
                  <button
                    key={category.id}
                    type="button"
                    className={`arc-chip${draft.cat.includes(category.slug) ? " is-active" : ""}`}
                    onClick={() => toggle("cat", category.slug)}
                    data-sound="filter"
                  >
                    {category.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="arc-filter-block">
            <div className="arc-filter-block__title">Tamaño</div>
            <div className="arc-filter-chips">
              {SIZE_FILTERS.map((size) => (
                <button
                  key={size.key}
                  type="button"
                  className={`arc-chip${draft.size.includes(size.key) ? " is-active" : ""}`}
                  onClick={() => toggle("size", size.key)}
                  data-sound="filter"
                >
                  {size.label}
                </button>
              ))}
            </div>
            <p className="arc-filter-hint">Aplica a productos con tamaño registrado.</p>
          </div>

          <div className="arc-filter-block">
            <div className="arc-filter-block__title">Precio en REF</div>
            <div className="arc-filter-price">
              <label>
                <span>Desde</span>
                <input
                  className="arc-input"
                  type="number"
                  min="0"
                  inputMode="decimal"
                  placeholder={String(prices.min)}
                  value={draft.min}
                  onChange={(event) => setDraft((prev) => ({ ...prev, min: event.target.value }))}
                />
              </label>
              <label>
                <span>Hasta</span>
                <input
                  className="arc-input"
                  type="number"
                  min="0"
                  inputMode="decimal"
                  placeholder={String(prices.max)}
                  value={draft.max}
                  onChange={(event) => setDraft((prev) => ({ ...prev, max: event.target.value }))}
                />
              </label>
            </div>
          </div>

          <div className="arc-filter-block">
            <div className="arc-filter-block__title">Extras</div>
            <label className="arc-check">
              <input
                type="checkbox"
                checked={draft.has3d}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, has3d: event.target.checked }))
                }
              />
              <span>Solo con modelo 3D/AR</span>
            </label>
          </div>

          <div className="arc-filter-block">
            <div className="arc-filter-block__title">Ordenar por</div>
            <select
              className="arc-select"
              value={draft.sort}
              onChange={(event) => setDraft((prev) => ({ ...prev, sort: event.target.value }))}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.key} value={option.key}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="arc-filter-drawer__foot">
          <button type="button" className="arc-btn arc-btn--ghost" onClick={clear} data-sound="filter">
            Limpiar
          </button>
          <button
            type="button"
            className="arc-btn"
            onClick={() => {
              onApply(draft);
              onClose();
            }}
            data-sound="filter"
          >
            <SlidersHorizontal size={15} /> Aplicar filtros
          </button>
        </div>
      </aside>
    </>
  );
}
