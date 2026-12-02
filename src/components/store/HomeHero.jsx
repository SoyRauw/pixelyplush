import { Link } from "react-router-dom";

export default function HomeHero({ settings, productCount, pikachuSlug }) {
  const hero = settings.hero || {};
  const link = pikachuSlug ? `/producto/${pikachuSlug}` : "/tienda";

  return (
    <section className="arc-hero">
      <div className="arc-container">
        <div className="arc-hero__grid">
          <div>
            <div className="arc-hero__badge">
              <span className="arc-badge arc-badge--cyan">
                {hero.badge || "NUEVA COLECCIÓN 2026"}
              </span>
            </div>
            <h1 className="arc-hero__title">
              {hero.title || "Abraza tu pasión."}{" "}
              <span className="arc-hero__accent">
                {hero.accent || "Colecciona leyendas."}
              </span>
            </h1>
            <p className="arc-hero__lead">
              {hero.subtitle ||
                "Peluches Pokémon de colección, 3D/AR y envíos a toda Venezuela."}
            </p>
            <div className="arc-btn-row">
              <Link to="/tienda" className="arc-btn">
                <span aria-hidden="true">▶</span> Press start
              </Link>
              <Link to="/tienda?has3d=1" className="arc-btn arc-btn--ghost">
                Ver 3D/AR
              </Link>
            </div>
            <p className="arc-hero__credit">
              1 crédito · Peluches Pokémon · {productCount || 19} ítems
            </p>
            <div className="arc-hero__stats">
              <div className="arc-stat">
                <span className="arc-stat__value">{productCount || 19}</span>
                <span className="arc-stat__label">Ítems en colección</span>
              </div>
              <div className="arc-stat">
                <span className="arc-stat__value">3D</span>
                <span className="arc-stat__label">Modelos y AR</span>
              </div>
              <div className="arc-stat">
                <span className="arc-stat__value">VE</span>
                <span className="arc-stat__label">Envíos nacionales</span>
              </div>
            </div>
          </div>

          <div className="arc-hero__visual">
            <div className="arc-hero__glow" aria-hidden="true" />
            <Link to={link} className="arc-hero__frame" aria-label="Ver Pikachu">
              <span className="arc-hero__floating arc-hero__floating--top">
                <span className="arc-badge arc-badge--cyan">3D/AR</span>
              </span>
              <img
                src="/assets/pikachu.webp"
                alt="Pikachu de peluche"
                className="arc-hero__image"
                fetchPriority="high"
              />
              <span className="arc-hero__floating arc-hero__floating--bottom">
                <span className="arc-badge arc-badge--coin">N.º 025</span>
              </span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
