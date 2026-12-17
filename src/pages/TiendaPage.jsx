import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, SlidersHorizontal, X } from "lucide-react";
import ProductCard from "../components/ProductCard";
import { ProductGridSkeleton } from "../components/ui/Skeletons";
import { productAttributesSearchText } from "../lib/categoryFields";
import CatalogFilters, {
  countActiveFilters,
  filtersFromParams,
  SIZE_FILTERS,
  SORT_OPTIONS,
} from "../components/store/CatalogFilters";
import { useCategories } from "../context/CategoriesContext";
import { fetchProducts } from "../lib/products";
import { RateNote } from "../components/PriceBs";
import Seo from "../components/Seo";
import { categorySeoDescription, categorySeoTitle } from "../lib/seo";
import { toGaItems, trackEvent } from "../lib/analytics";

export default function TiendaPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") || "");
  const [filterOpen, setFilterOpen] = useState(false);
  const { categories } = useCategories();

  const filters = useMemo(() => filtersFromParams(params), [params]);
  const query = params.get("q") || "";

  useEffect(() => {
    let mounted = true;
    fetchProducts()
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

  useEffect(() => {
    setSearch(params.get("q") || "");
  }, [params]);

  const setParam = (key, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
  };

  const applyFilters = (draft) => {
    const next = new URLSearchParams(params);
    ["cat", "size", "min", "max", "has3d", "sort"].forEach((key) => next.delete(key));
    if (draft.cat?.length) next.set("cat", draft.cat.join(","));
    if (draft.size?.length) next.set("size", draft.size.join(","));
    if (draft.min) next.set("min", draft.min);
    if (draft.max) next.set("max", draft.max);
    if (draft.has3d) next.set("has3d", "1");
    if (draft.sort && draft.sort !== "featured") next.set("sort", draft.sort);
    setParams(next);
    trackEvent("filter_apply", {
      category: draft.cat?.join(",") || null,
      size: draft.size || [],
      min: draft.min || null,
      max: draft.max || null,
      has_3d: Boolean(draft.has3d),
      sort: draft.sort || "featured",
    });
  };

  const removeFilter = (key, value) => {
    const next = new URLSearchParams(params);
    if (key === "cat" || key === "size") {
      const list = (next.get(key) || "").split(",").filter((item) => item && item !== value);
      if (list.length) next.set(key, list.join(","));
      else next.delete(key);
    } else {
      next.delete(key);
    }
    setParams(next);
  };

  const clearFilters = () => {
    setParams(new URLSearchParams(), { replace: true });
    setSearch("");
  };

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    const selectedCats = filters.cat;
    const selectedSizes = filters.size
      .map((key) => SIZE_FILTERS.find((size) => size.key === key))
      .filter(Boolean);
    const min = filters.min === "" ? null : Number(filters.min);
    const max = filters.max === "" ? null : Number(filters.max);

    const list = products.filter((product) => {
      const haystack = [
        product.name,
        product.description,
        product.sku,
        product.category?.name,
        product.pokedex_number,
        product.material,
        product.color,
        product.dimensions,
        ...(product.types || []),
        productAttributesSearchText(product),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (term && !haystack.includes(term)) return false;

      if (selectedCats.length > 0 && !selectedCats.includes(product.category?.slug)) {
        return false;
      }

      if (selectedSizes.length > 0) {
        const size = Number(product.size_cm);
        if (!size) return false;
        const match = selectedSizes.some((group) => size >= group.min && size <= group.max);
        if (!match) return false;
      }

      const price = Number(product.price);
      if (min !== null && Number.isFinite(min) && price < min) return false;
      if (max !== null && Number.isFinite(max) && price > max) return false;
      if (filters.has3d && !product.model_3d_url) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (filters.sort === "price-asc") return Number(a.price) - Number(b.price);
      if (filters.sort === "price-desc") return Number(b.price) - Number(a.price);
      if (filters.sort === "name") return a.name.localeCompare(b.name, "es");
      if (filters.sort === "newest") {
        return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      }
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.name.localeCompare(b.name, "es");
    });
  }, [products, query, filters]);

  const selectedCategory =
    filters.cat.length === 1
      ? categories.find((category) => category.slug === filters.cat[0])
      : null;
  const heading = selectedCategory?.name || "Peluches y bolsos";
  const activeFilters = countActiveFilters(filters, query);
  const categoryMap = new Map(categories.map((category) => [category.slug, category]));

  const onlyCategoryFilter =
    Boolean(selectedCategory) &&
    !query &&
    filters.size.length === 0 &&
    filters.min === "" &&
    filters.max === "" &&
    !filters.has3d &&
    filters.sort === "featured";
  const canonicalPath = onlyCategoryFilter
    ? `/categoria/${selectedCategory.slug}`
    : "/tienda";
  const noindex =
    !onlyCategoryFilter &&
    (activeFilters > 0 || Boolean(query) || filters.sort !== "featured");

  const pageTitle = selectedCategory
    ? categorySeoTitle(selectedCategory)
    : "Peluches, bolsos y coleccionables geek | Pixel & Plush";
  const pageDescription = selectedCategory
    ? categorySeoDescription(selectedCategory)
    : "Explora peluches, bolsos y coleccionables en Pixel & Plush. Stock real, modelos 3D/AR, precios de referencia en bolívares y envíos a toda Venezuela.";

  useEffect(() => {
    if (loading) return;
    trackEvent("view_item_list", {
      item_list_name: selectedCategory
        ? `Tienda: ${selectedCategory.name}`
        : "Catálogo",
      items: toGaItems(filtered),
    });
  }, [loading, filtered, selectedCategory]);

  return (
    <div className="arc-app">
      <Seo
        title={pageTitle}
        description={pageDescription}
        path={canonicalPath}
        noindex={noindex}
      />

      <main className="arc-main">
        <section className="arc-catalog-head">
          <div className="arc-container">
            <div className="arc-eyebrow">▶ Catálogo</div>
            <h1 className="arc-title arc-title--lg">{heading}</h1>
            <p className="arc-subtitle" style={{ marginLeft: "auto", marginRight: "auto" }}>
              Peluches, bolsos y coleccionables con stock real. Combina filtros y
              encuentra tu próxima pieza.
            </p>
          </div>
        </section>

        <section className="arc-container" style={{ paddingBottom: 72 }}>
          <div className="arc-catalog-toolbar">
            <form
              className="arc-catalog-search"
              onSubmit={(event) => {
                event.preventDefault();
                const term = search.trim();
                setParam("q", term);
                trackEvent("search", { search_term: term });
              }}
            >
              <Search size={16} aria-hidden="true" />
              <input
                className="arc-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="BUSCAR PRODUCTO, CATEGORÍA O COLOR..."
                aria-label="Buscar productos"
              />
              <button type="submit" className="arc-btn arc-btn--sm" data-sound="filter">
                Buscar
              </button>
            </form>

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
              value={filters.sort}
              onChange={(event) => setParam("sort", event.target.value === "featured" ? "" : event.target.value)}
            >
              {SORT_OPTIONS.map((sort) => (
                <option key={sort.key} value={sort.key}>
                  {sort.label}
                </option>
              ))}
            </select>
          </div>

          {(activeFilters > 0 || query) && (
            <div className="arc-active-filters">
              {query && (
                <button type="button" className="arc-chip is-active" onClick={() => setParam("q", "")} data-sound="filter">
                  “{query}” <X size={12} />
                </button>
              )}
              {filters.cat.map((slug) => (
                <button key={slug} type="button" className="arc-chip is-active" onClick={() => removeFilter("cat", slug)} data-sound="filter">
                  {categoryMap.get(slug)?.name || slug} <X size={12} />
                </button>
              ))}
              {filters.size.map((key) => (
                <button key={key} type="button" className="arc-chip is-active" onClick={() => removeFilter("size", key)} data-sound="filter">
                  {SIZE_FILTERS.find((size) => size.key === key)?.label || key} <X size={12} />
                </button>
              ))}
              {filters.min && (
                <button type="button" className="arc-chip is-active" onClick={() => removeFilter("min")} data-sound="filter">
                  Desde ${filters.min} REF <X size={12} />
                </button>
              )}
              {filters.max && (
                <button type="button" className="arc-chip is-active" onClick={() => removeFilter("max")} data-sound="filter">
                  Hasta ${filters.max} REF <X size={12} />
                </button>
              )}
              {filters.has3d && (
                <button type="button" className="arc-chip is-active" onClick={() => removeFilter("has3d")} data-sound="filter">
                  3D/AR <X size={12} />
                </button>
              )}
              <button type="button" className="arc-link-arrow" onClick={clearFilters} data-sound="filter">
                Limpiar todo
              </button>
            </div>
          )}

          <div className="arc-results">
            <span>
              {filtered.length} {filtered.length === 1 ? "producto" : "productos"}
            </span>
            <RateNote />
          </div>

          {loading ? (
            <ProductGridSkeleton count={8} />
          ) : filtered.length === 0 ? (
            <div className="arc-empty">
              <div className="arc-empty__icon" aria-hidden="true">▣</div>
              <h3>No encontramos ese producto</h3>
              <p>Prueba con otra categoría, tamaño o limpia los filtros.</p>
              <button type="button" className="arc-btn arc-btn--sm" onClick={clearFilters} data-sound="filter">
                Ver todo
              </button>
            </div>
          ) : (
            <div className="arc-products">
              {filtered.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 4} />
              ))}
            </div>
          )}
        </section>
      </main>

      <CatalogFilters
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        categories={categories}
        products={products}
        value={filters}
        onApply={applyFilters}
      />
    </div>
  );
}
