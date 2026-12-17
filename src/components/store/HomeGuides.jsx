import { Link } from "react-router-dom";
import { GUIDES } from "../../content/guides";

export default function HomeGuides() {
  const featured = GUIDES.slice(0, 3);
  return (
    <section className="arc-section">
      <div className="arc-container">
        <div className="arc-section-head">
          <div>
            <div className="arc-eyebrow">▶ Guías de compra</div>
            <h2 className="arc-title">Elige con calma</h2>
            <p className="arc-subtitle">
              Consejos sobre tamaños, cuidados, envíos y regalos geek en
              Venezuela.
            </p>
          </div>
          <Link to="/guias" className="arc-link-arrow">
            Ver todas
          </Link>
        </div>

        <div className="arc-guides-grid">
          {featured.map((guide) => (
            <article className="arc-guide-card" key={guide.slug}>
              <div className="arc-eyebrow">▶ {guide.readingTime} de lectura</div>
              <h2>{guide.title}</h2>
              <p>{guide.description}</p>
              <Link to={`/guias/${guide.slug}`} className="arc-link-arrow">
                Leer guía
              </Link>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
