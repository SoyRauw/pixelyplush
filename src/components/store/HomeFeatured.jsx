import { Link } from "react-router-dom";
import ProductCard from "../ProductCard";

export default function HomeFeatured({ products, loading }) {
  return (
    <section className="arc-section arc-section--panel">
      <div className="arc-container">
        <div className="arc-section-head">
          <div>
            <div className="arc-eyebrow">▶ Pokédex de peluches</div>
            <h2 className="arc-title">Ítems destacados</h2>
            <p className="arc-subtitle">
              Colección seleccionada a mano. Stock real, sin escasez inventada.
            </p>
          </div>
          <Link to="/tienda" className="arc-link-arrow">
            Ver catálogo
          </Link>
        </div>

        <div className="arc-products">
          {loading
            ? Array.from({ length: 4 }).map((_, index) => (
                <div className="arc-skeleton" key={index} />
              ))
            : products.map((product, index) => (
                <ProductCard key={product.id} product={product} priority={index < 2} />
              ))}
        </div>
      </div>
    </section>
  );
}
