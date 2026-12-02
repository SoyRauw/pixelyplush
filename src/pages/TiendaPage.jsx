import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import ProductCard from "../components/ProductCard";
import { fetchProducts } from "../lib/products";

const SIZE_FILTERS = [
  { key: "mini", label: "Mini", min: 0, max: 25 },
  { key: "medium", label: "Mediano", min: 26, max: 45 },
  { key: "large", label: "Grande", min: 46, max: 60 },
  { key: "xl", label: "XL", min: 61, max: 999 },
];

const SORTS = [
  { key: "featured", label: "Destacados" },
  { key: "price-asc", label: "Precio: menor a mayor" },
  { key: "price-desc", label: "Precio: mayor a menor" },
  { key: "name", label: "Nombre A–Z" },
  { key: "newest", label: "Más nuevos" },
];

export default function TiendaPage() {
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState(params.get("q") || "");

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
    setParams(next, { replace: true });
  };

  const clearFilters = () => {
    setParams(new URLSearchParams(), { replace: true });
    setSearch("");
  };

  const filtered = useMemo(() => {
    const q = (params.get("q") || "").trim().toLowerCase();
    const size = params.get("size") || "";
    const has3d = params.get("has3d") === "1";
    const featured = params.get("featured") === "1";
    const stock = params.get("stock") || "";
    const sort = params.get("sort") || "featured";
    const group = SIZE_FILTERS.find((item) => item.key === size);

    const list = products.filter((product) => {
      const haystack = `${product.name} ${(product.types || []).join(" ")} ${product.description || ""}`.toLowerCase();
      if (q && !haystack.includes(q)) return false;
      if (group && (Number(product.size_cm) < group.min || Number(product.size_cm) > group.max)) return false;
      if (has3d && !product.model_3d_url) return false;
      if (featured && !product.featured) return false;
      if (stock === "in" && Number(product.stock) <= 0) return false;
      if (stock === "out" && Number(product.stock) > 0) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sort === "price-asc") return Number(a.price) - Number(b.price);
      if (sort === "price-desc") return Number(b.price) - Number(a.price);
      if (sort === "name") return a.name.localeCompare(b.name, "es");
      if (sort === "newest") return new Date(b.created_at || 0) - new Date(a.created_at || 0);
      if (a.featured !== b.featured) return a.featured ? -1 : 1;
      return a.name.localeCompare(b.name, "es");
    });
  }, [products, params]);

  const activeFilters = ["q", "size", "has3d", "featured", "stock"].filter((key) =>
    params.get(key)
  ).length;

  return (
    <div className="arc-app">
      <Helmet>
        <title>Peluches Pokémon | Pixel &amp; Plush</title>
        <meta
          name="description"
          content="Explora todos los peluches Pokémon de Pixel & Plush: tamaños, modelos 3D/AR, precios y disponibilidad real."
        />
        <link rel="canonical" href="https://pixelyplush.web.app/tienda" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://pixelyplush.web.app/tienda" />
        <meta property="og:title" content="Peluches Pokémon | Pixel & Plush" />
        <meta property="og:description" content="Explora todos los peluches Pokémon: tamaños, modelos 3D/AR, precios y disponibilidad real." />
        <meta property="og:image" content="https://pixelyplush.web.app/assets/pikachu.webp" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Peluches Pokémon | Pixel & Plush" />
        <meta name="twitter:description" content="Explora todos los peluches Pokémon: tamaños, modelos 3D/AR y stock real." />
        <meta name="twitter:image" content="https://pixelyplush.web.app/assets/pikachu.webp" />
      </Helmet>

      <main className="arc-main">
        <section className="arc-catalog-head">
          <div className="arc-container">
            <div className="arc-eyebrow">▶ Pokédex de peluches</div>
            <h1 className="arc-title arc-title--lg">Peluches Pokémon</h1>
            <p className="arc-subtitle" style={{ marginLeft: "auto", marginRight: "auto" }}>
              Colección completa, stock real y modelos 3D/AR. Elige tu
              compañero y revisa su ficha.
            </p>
          </div>
        </section>

        <section className="arc-container" style={{ paddingBottom: 72 }}>
          <div className="arc-filters">
            <form
              style={{ display: "flex", gap: 10, flex: "1 1 280px" }}
              onSubmit={(event) => {
                event.preventDefault();
                setParam("q", search.trim());
              }}
            >
              <input
                className="arc-search"
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="BUSCAR ÍTEM, TIPO O TAMAÑO..."
                aria-label="Buscar peluches"
              />
              <button type="submit" className="arc-btn arc-btn--sm">
                Buscar
              </button>
            </form>
            <select
              className="arc-select"
              aria-label="Ordenar"
              value={params.get("sort") || "featured"}
              onChange={(event) => setParam("sort", event.target.value)}
            >
              {SORTS.map((sort) => (
                <option key={sort.key} value={sort.key}>
                  {sort.label}
                </option>
              ))}
            </select>
          </div>

          <div className="arc-chip-row" style={{ marginBottom: 18 }}>
            <button
              type="button"
              className={`arc-chip${activeFilters === 0 ? " is-active" : ""}`}
              onClick={clearFilters}
            >
              Todos
            </button>
            {SIZE_FILTERS.map((size) => (
              <button
                key={size.key}
                type="button"
                className={`arc-chip${params.get("size") === size.key ? " is-active" : ""}`}
                onClick={() =>
                  setParam("size", params.get("size") === size.key ? "" : size.key)
                }
              >
                {size.label}
              </button>
            ))}
            <button
              type="button"
              className={`arc-chip${params.get("has3d") === "1" ? " is-active" : ""}`}
              onClick={() => setParam("has3d", params.get("has3d") === "1" ? "" : "1")}
            >
              3D/AR
            </button>
            <button
              type="button"
              className={`arc-chip${params.get("featured") === "1" ? " is-active" : ""}`}
              onClick={() =>
                setParam("featured", params.get("featured") === "1" ? "" : "1")
              }
            >
              Destacados
            </button>
            <button
              type="button"
              className={`arc-chip${params.get("stock") === "in" ? " is-active" : ""}`}
              onClick={() => setParam("stock", params.get("stock") === "in" ? "" : "in")}
            >
              Disponibles
            </button>
            <button
              type="button"
              className={`arc-chip${params.get("stock") === "out" ? " is-active" : ""}`}
              onClick={() => setParam("stock", params.get("stock") === "out" ? "" : "out")}
            >
              Agotados
            </button>
          </div>

          <div className="arc-results">
            <span>
              {filtered.length} {filtered.length === 1 ? "ítem" : "ítems"} en la
              Pokédex
            </span>
            {activeFilters > 0 && (
              <button type="button" className="arc-link-arrow" onClick={clearFilters}>
                Limpiar filtros
              </button>
            )}
          </div>

          {loading ? (
            <div className="arc-products">
              {Array.from({ length: 8 }).map((_, index) => (
                <div className="arc-skeleton" key={index} />
              ))}
            </div>
          ) : filtered.length === 0 ? (
            <div className="arc-empty">
              <div className="arc-empty__icon" aria-hidden="true">▣</div>
              <h3>No encontramos ese ítem</h3>
              <p>Prueba con otro nombre, tamaño o limpia los filtros.</p>
              <button type="button" className="arc-btn arc-btn--sm" onClick={clearFilters}>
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
    </div>
  );
}
