import { useMemo } from "react";
import { Link } from "react-router-dom";
import { useCategories } from "../../context/CategoriesContext";
import PixelIcon from "../ui/PixelIcon";

const ICONS = { plush: "pokeball", bag: "backpack", other: "star" };

export default function HomeCategories({ products = [], loading = false }) {
  const { categories } = useCategories();
  const counts = useMemo(() => {
    const map = new Map();
    products.forEach((product) => {
      if (!product.category_id) return;
      map.set(product.category_id, (map.get(product.category_id) || 0) + 1);
    });
    return map;
  }, [products]);

  if (categories.length === 0) return null;

  return (
    <section className="arc-section">
      <div className="arc-container">
        <div className="arc-section-head">
          <div>
            <div className="arc-eyebrow">▶ Elige tu categoría</div>
            <h2 className="arc-title">Explora la colección</h2>
            <p className="arc-subtitle">
              Peluches para abrazar, bolsos para llevar y piezas para exhibir.
            </p>
          </div>
          <Link to="/tienda" className="arc-link-arrow">
            Ver todo
          </Link>
        </div>

        <div className="arc-category-grid">
          {categories.map((category) => {
            const count = counts.get(category.id) || 0;
            const content = (
              <>
                <span className="arc-category-card__visual">
                  {category.image_url ? (
                    <img
                      src={category.image_url}
                      alt=""
                      loading="lazy"
                      onError={(event) => {
                        event.currentTarget.src = "/assets/placeholder.svg";
                      }}
                    />
                  ) : (
                    <PixelIcon name={ICONS[category.kind] || "star"} size={42} />
                  )}
                </span>
                <span className="arc-category-card__body">
                  <span className="arc-category-card__name">{category.name}</span>
                  <span className="arc-category-card__meta">
                    {loading
                      ? "Cargando..."
                      : count > 0
                        ? `${count} ${count === 1 ? "ítem" : "ítems"}`
                        : "Próximamente"}
                  </span>
                </span>
                <span className="arc-category-card__arrow" aria-hidden="true">
                  {loading ? "…" : count > 0 ? "▶" : "✦"}
                </span>
              </>
            );

            return count > 0 && !loading ? (
              <Link
                key={category.id}
                to={`/tienda?cat=${category.slug}`}
                className="arc-category-card"
              >
                {content}
              </Link>
            ) : (
              <div key={category.id} className="arc-category-card is-soon">
                {content}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
