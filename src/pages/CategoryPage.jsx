import { useEffect, useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { SlidersHorizontal, X } from "lucide-react";
import ProductCard from "../components/ProductCard";
import { ProductGridSkeleton } from "../components/ui/Skeletons";
import Seo from "../components/Seo";
import CatalogFilters, {
  countActiveFilters,
  filtersFromParams,
  SIZE_FILTERS,
  SORT_OPTIONS,
} from "../components/store/CatalogFilters";
import { useCategories } from "../context/CategoriesContext";
import { fetchProducts } from "../lib/products";
import { RateNote } from "../components/PriceBs";
import {
  absoluteUrl,
  buildBreadcrumbJsonLd,
  categorySeoDescription,
  categorySeoTitle,
} from "../lib/seo";
import { toGaItems, trackEvent } from "../lib/analytics";

export default function CategoryPage() {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterOpen, setFilterOpen] = useState(false);
  const { categories, loading: categoriesLoading } = useCategories();

  useEffect(() => {
    let mounted = true;
    fetchProducts({ includeOutOfStock: true })
      .then((data) => {
        if (mounted) setProducts(data);
      })
      .catch(() => {
        if (mounted) setProducts([]);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const category = useMemo(
    () =>
      categories.find(
        (item) => String(item.slug).toLowerCase() === String(slug || "").toLowerCase()
      ) || null,
    [categories, slug]
  );

  const filters = useMemo(() => filtersFromParams(params), [params]);
  const cleanFilters = useMemo(() => ({ ...filters, cat: [] }), [filters]);

  const categoryProducts = useMemo(
    () =>
      category
        ? products.filter((product) => product.category_id === category.id)
        : [],
    [products, category]
  );

  const filtered = useMemo(() => {
    const selectedSizes = cleanFilters.size
      .map((key) => SIZE_FILTERS.find((size) => size.key === key))
      .filter(Boolean);
    const min = cleanFilters.min === "" ? null : Number(cleanFilters.min);
    const max = cleanFilters.max === "" ? null : Number(cleanFilters.max);

    const list = categoryProducts.filter((product) => {
      if (selectedSizes.length > 0) {
        const size = Number(product.size_cm);
        if (!size) return false;
        const match = selectedSizes.some(
          (group) => size >= group.min && size <= group.max
        );
        if (!match) return false;
      }

      const price = Number(product.price);
      if (min !== null && Number.isFinite(min) && price < min) return false;
      if (max !== null && Number.isFinite(max) && price > max) return false;
      if (cleanFilters.has3d && !product.model_3d_url) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (cleanFilters.sort === "price-asc") return Number(a.price) - Number(b.price);
      if (cleanFilters.sort === "price-desc") return Number(b.price) - Number(a.price);
      if (cleanFilters.sort === "name") return a.name.localeCompare(b.name, "es");
      if (cleanFilters.sort === "newest") {
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      }
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.name.localeCompare(b.name, "es");
    });
  }, [categoryProducts, cleanFilters]);

  const activeFilters = countActiveFilters(cleanFilters);
  const hasExtraFilters =
    cleanFilters.size.length > 0 ||
    cleanFilters.min !== "" ||
    cleanFilters.max !== "" ||
    cleanFilters.has3d ||
    cleanFilters.sort !== "featured";

  function setParam(key, value) {
    const next = new URLSearchParams(params);
    next.delete("cat");
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  }

  function applyFilters(draft) {
    const next = new URLSearchParams(params);
    ["cat", "size", "min", "max", "has3d", "sort"].forEach((key) => next.delete(key));
    if (draft.size?.length) next.set("size", draft.size.join(","));
    if (draft.min) next.set("min", draft.min);
    if (draft.max) next.set("max", draft.max);
    if (draft.has3d) next.set("has3d", "1");
    if (draft.sort && draft.sort !== "featured") next.set("sort", draft.sort);
    setParams(next);
    trackEvent("filter_apply", {
      category: category?.slug,
      size: draft.size || [],
      min: draft.min || null,
      max: draft.max || null,
      has_3d: Boolean(draft.has3d),
      sort: draft.sort || "featured",
    });
  }

  function removeFilter(key, value) {
    const next = new URLSearchParams(params);
    if (key === "size") {
      const list = (next.get(key) || "")
        .split(",")
        .filter((item) => item && item !== value);
      if (list.length) next.set(key, list.join(","));
      else next.delete(key);
    } else {
      next.delete(key);
    }
    setParams(next);
  }

  function clearFilters() {
    setParams(new URLSearchParams(), { replace: true });
  }

  useEffect(() => {
    if (loading || !category) return;
    trackEvent("view_item_list", {
      item_list_name: `Categoría: ${category.name}`,
      items: toGaItems(filtered),
    });
  }, [loading, category, filtered]);

  if (categoriesLoading || loading) {
    return (
      <div className="arc-app">
        <main className="arc-main">
          <div className="arc-container arc-page">
            <div className="arc-skeleton" style={{ minHeight: 120, marginBottom: 24 }} />
            <ProductGridSkeleton count={8} />
          </div>
        </main>
      </div>
    );
  }

  if (!category) {
    return (
      <div className="arc-app">
        <Seo
          title="Categoría no encontrada | Pixel & Plush"
          description="La categoría que buscas no está disponible."
          path="/tienda"
          noindex
          canonical={false}
        />
        <main className="arc-main">
          <div className="arc-container arc-page">
            <div className="arc-empty">
              <div className="arc-empty__icon" aria-hidden="true">▣</div>
              <h3>Categoría no encontrada</h3>
              <p>Esa categoría no existe o cambió de enlace.</p>
              <Link to="/tienda" className="arc-btn arc-btn--sm">
                Ver todo el catálogo
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const path = `/categoria/${category.slug}`;
  const title = categorySeoTitle(category);
  const description = categorySeoDescription(category);
  const breadcrumbs = [
    { name: "Inicio", path: "/" },
    { name: "Tienda", path: "/tienda" },
    { name: category.name, path },
  ];
  const itemList = categoryProducts.slice(0, 50).map((product, index) => ({
    "@type": "ListItem",
    position: index + 1,
    url: absoluteUrl(`/producto/${product.slug}`),
    name: product.name,
  }));
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: title,
        description,
        url: absoluteUrl(path),
        inLanguage: "es-VE",
        isPartOf: {
          "@type": "WebSite",
          name: "Pixel & Plush",
          url: absoluteUrl("/"),
        },
        ...(itemList.length
          ? {
              mainEntity: {
                "@type": "ItemList",
                numberOfItems: itemList.length,
                itemListElement: itemList,
              },
            }
          : {}),
      },
      buildBreadcrumbJsonLd(breadcrumbs),
    ],
  };

  return (
    <div className="arc-app">
      <Seo
        title={title}
        description={description}
        path={path}
        image={category.image_url || undefined}
        imageAlt={category.name}
        noindex={hasExtraFilters}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="arc-main">
        <section className="arc-catalog-head arc-category-head">
          <div className="arc-container">
            <nav
              className="arc-breadcrumbs"
              aria-label="Migas de pan"
              style={{ justifyContent: "center" }}
            >
              <Link to="/">Inicio</Link>
              <span>/</span>
              <Link to="/tienda">Tienda</Link>
              <span>/</span>
              <span>{category.name}</span>
            </nav>
            <div className="arc-eyebrow">▶ Categoría</div>
            <h1 className="arc-title arc-title--lg">{category.name}</h1>
            {category.description ? (
              <p
                className="arc-subtitle"
                style={{ marginLeft: "auto", marginRight: "auto" }}
              >
                {category.description}
              </p>
            ) : null}
            {category.image_url ? (
              <img
                className="arc-category-head__image"
                src={category.image_url}
                alt={category.name}
                loading="lazy"
                onError={(event) => {
                  event.currentTarget.style.display = "none";
                }}
              />
            ) : null}
          </div>
        </section>

        <section className="arc-container" style={{ paddingBottom: 72 }}>
          <div className="arc-catalog-toolbar">
            <div className="arc-results" style={{ flex: "1 1 180px", margin: 0 }}>
              <span>
                {filtered.length} {filtered.length === 1 ? "producto" : "productos"}
              </span>
              <RateNote />
            </div>

            <button
              type="button"
              className={`arc-btn arc-btn--ghost arc-filter-toggle${activeFilters > 0 ? " has-filters" : ""}`}
              onClick={() => setFilterOpen(true)}
              data-sound="open"
            >
              <SlidersHorizontal size={15} />
              Filtros
              {activeFilters > 0 && <span className="arc-filter-count">{activeFilters}</span>}
            </button>

            <select
              className="arc-select arc-catalog-sort"
              aria-label="Ordenar"
              value={cleanFilters.sort}
              onChange={(event) =>
                setParam("sort", event.target.value === "featured" ? "" : event.target.value)
              }
            >
              {SORT_OPTIONS.map((sort) => (
                <option key={sort.key} value={sort.key}>
                  {sort.label}
                </option>
              ))}
            </select>
          </div>

          {activeFilters > 0 && (
            <div className="arc-active-filters">
              {cleanFilters.size.map((key) => (
                <button
                  key={key}
                  type="button"
                  className="arc-chip is-active"
                  onClick={() => removeFilter("size", key)}
                  data-sound="filter"
                >
                  {SIZE_FILTERS.find((size) => size.key === key)?.label || key}{" "}
                  <X size={12} />
                </button>
              ))}
              {cleanFilters.min && (
                <button
                  type="button"
                  className="arc-chip is-active"
                  onClick={() => removeFilter("min")}
                  data-sound="filter"
                >
                  Desde ${cleanFilters.min} REF <X size={12} />
                </button>
              )}
              {cleanFilters.max && (
                <button
                  type="button"
                  className="arc-chip is-active"
                  onClick={() => removeFilter("max")}
                  data-sound="filter"
                >
                  Hasta ${cleanFilters.max} REF <X size={12} />
                </button>
              )}
              {cleanFilters.has3d && (
                <button
                  type="button"
                  className="arc-chip is-active"
                  onClick={() => removeFilter("has3d")}
                  data-sound="filter"
                >
                  3D/AR <X size={12} />
                </button>
              )}
              <button
                type="button"
                className="arc-link-arrow"
                onClick={clearFilters}
                data-sound="filter"
              >
                Limpiar todo
              </button>
            </div>
          )}

          {filtered.length === 0 ? (
            <div className="arc-empty">
              <div className="arc-empty__icon" aria-hidden="true">▣</div>
              <h3>
                {categoryProducts.length === 0
                  ? "Aún no hay productos en esta categoría"
                  : "No encontramos productos con esos filtros"}
              </h3>
              <p>
                {categoryProducts.length === 0
                  ? "Vuelve pronto o escríbenos para avisarte cuando lleguen novedades."
                  : "Prueba con otro tamaño, precio o limpia los filtros."}
              </p>
              {activeFilters > 0 ? (
                <button
                  type="button"
                  className="arc-btn arc-btn--sm"
                  onClick={clearFilters}
                  data-sound="filter"
                >
                  Ver todo
                </button>
              ) : (
                <Link to="/tienda" className="arc-btn arc-btn--sm">
                  Ver catálogo completo
                </Link>
              )}
            </div>
          ) : (
            <div className="arc-products">
              {filtered.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 4} />
              ))}
            </div>
          )}

          <div className="arc-btn-row" style={{ marginTop: 28 }}>
            <Link to="/tienda" className="arc-link-arrow">
              Ver todo el catálogo
            </Link>
            <Link to="/guias" className="arc-link-arrow">
              Guías de compra
            </Link>
          </div>
        </section>
      </main>

      <CatalogFilters
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        categories={categories}
        products={categoryProducts}
        value={cleanFilters}
        onApply={applyFilters}
        hideCategories
      />
    </div>
  );
}
