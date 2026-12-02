import { Link } from "react-router-dom";

export default function HomeSpotlight({ product }) {
  if (!product) return null;
  const image = product.images?.[0] || "/assets/bulbasur.webp";

  return (
    <section className="arc-section arc-section--panel">
      <div className="arc-container">
        <div className="arc-lore">
          <img
            src={image}
            alt={product.name}
            className="arc-lore__image"
            loading="lazy"
            onError={(event) => {
              event.currentTarget.src = "/assets/pikachu.webp";
            }}
          />
          <div className="arc-lore__box">
            <div className="arc-eyebrow">▶ Pantalla de inspección</div>
            <h2>Míralo desde todos los ángulos</h2>
            <p>
              Abre la ficha de {product.name} y usa el visor 3D/AR para
              imaginarlo en tu colección antes de elegirlo.
            </p>
            <div className="arc-btn-row" style={{ marginTop: 18 }}>
              <Link to={`/producto/${product.slug}`} className="arc-btn">
                Inspeccionar 3D
              </Link>
              <Link to="/tienda?has3d=1" className="arc-btn arc-btn--ghost">
                Ver todos con 3D
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
