import { Link } from "react-router-dom";
import Seo from "../components/Seo";
import { GUIDES } from "../content/guides";
import { absoluteUrl, buildBreadcrumbJsonLd } from "../lib/seo";

export default function GuidesPage() {
  const title = "Guías para comprar peluches y bolsos geek | Pixel & Plush";
  const description =
    "Guías prácticas sobre peluches, bolsos y regalos geek en Venezuela: tamaños, cuidados, envíos y compras en Maracaibo.";

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        name: title,
        description,
        url: absoluteUrl("/guias"),
        inLanguage: "es-VE",
        hasPart: GUIDES.map((guide) => ({
          "@type": "Article",
          headline: guide.title,
          url: absoluteUrl(`/guias/${guide.slug}`),
          description: guide.description,
        })),
      },
      buildBreadcrumbJsonLd([
        { name: "Inicio", path: "/" },
        { name: "Guías", path: "/guias" },
      ]),
    ],
  };

  return (
    <div className="arc-app">
      <Seo title={title} description={description} path="/guias" />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="arc-main">
        <div className="arc-container arc-page">
          <nav className="arc-breadcrumbs" aria-label="Migas de pan">
            <Link to="/">Inicio</Link>
            <span>/</span>
            <span>Guías</span>
          </nav>

          <div className="arc-page-head">
            <div className="arc-eyebrow">▶ Guías de compra</div>
            <h1 className="arc-title arc-title--lg">
              Guías para elegir tu próxima pieza
            </h1>
            <p
              className="arc-subtitle"
              style={{ marginLeft: "auto", marginRight: "auto" }}
            >
              Consejos prácticos sobre tamaños, cuidados, envíos y regalos geek
              en Venezuela.
            </p>
          </div>

          <div className="arc-guides-grid">
            {GUIDES.map((guide) => (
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

          <div className="arc-btn-row" style={{ marginTop: 28 }}>
            <Link to="/tienda" className="arc-btn">
              Ver catálogo
            </Link>
            <Link to="/categoria/peluches" className="arc-btn arc-btn--ghost">
              Ver peluches
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
