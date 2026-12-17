import { Link, useParams } from "react-router-dom";
import Seo from "../components/Seo";
import { GUIDES, getGuideBySlug } from "../content/guides";
import {
  DEFAULT_OG_IMAGE,
  SITE_URL,
  absoluteUrl,
  buildBreadcrumbJsonLd,
} from "../lib/seo";

export default function GuidePage() {
  const { slug } = useParams();
  const guide = getGuideBySlug(slug);

  if (!guide) {
    return (
      <div className="arc-app">
        <Seo
          title="Guía no encontrada | Pixel & Plush"
          description="La guía que buscas no está disponible."
          path={`/guias/${slug || ""}`}
          noindex
          canonical={false}
        />
        <main className="arc-main">
          <div className="arc-container arc-page">
            <div className="arc-empty">
              <div className="arc-empty__icon" aria-hidden="true">▣</div>
              <h3>Guía no encontrada</h3>
              <p>Esa guía no existe o cambió de enlace.</p>
              <Link to="/guias" className="arc-btn arc-btn--sm">
                Ver todas las guías
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  const path = `/guias/${guide.slug}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        headline: guide.title,
        description: guide.seoDescription || guide.description,
        image: [DEFAULT_OG_IMAGE],
        datePublished: guide.date,
        dateModified: guide.date,
        inLanguage: "es-VE",
        articleSection: "Guías de compra",
        author: {
          "@type": "Organization",
          name: "Pixel & Plush",
          url: `${SITE_URL}/`,
        },
        publisher: {
          "@type": "Organization",
          name: "Pixel & Plush",
          logo: {
            "@type": "ImageObject",
            url: `${SITE_URL}/favicon.svg`,
          },
        },
        mainEntityOfPage: {
          "@type": "WebPage",
          "@id": absoluteUrl(path),
        },
      },
      buildBreadcrumbJsonLd([
        { name: "Inicio", path: "/" },
        { name: "Guías", path: "/guias" },
        { name: guide.title, path },
      ]),
      ...(guide.faq?.length
        ? [
            {
              "@type": "FAQPage",
              mainEntity: guide.faq.map((item) => ({
                "@type": "Question",
                name: item.q,
                acceptedAnswer: {
                  "@type": "Answer",
                  text: item.a,
                },
              })),
            },
          ]
        : []),
    ],
  };

  const related = GUIDES.filter((item) => item.slug !== guide.slug).slice(0, 3);

  return (
    <div className="arc-app">
      <Seo
        title={guide.seoTitle}
        description={guide.seoDescription || guide.description}
        path={path}
        image={DEFAULT_OG_IMAGE}
        imageAlt={guide.title}
        type="article"
      >
        <meta property="article:published_time" content={guide.date} />
        <meta property="article:section" content="Guías de compra" />
      </Seo>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="arc-main">
        <div className="arc-container arc-page">
          <nav className="arc-breadcrumbs" aria-label="Migas de pan">
            <Link to="/">Inicio</Link>
            <span>/</span>
            <Link to="/guias">Guías</Link>
            <span>/</span>
            <span>{guide.shortTitle}</span>
          </nav>

          <article className="arc-guide">
            <header className="arc-guide__head">
              <div className="arc-eyebrow">▶ Guía de compra · {guide.readingTime}</div>
              <h1 className="arc-title arc-title--lg">{guide.title}</h1>
              <p className="arc-subtitle">{guide.description}</p>
            </header>

            <div className="arc-guide__body">
              {guide.sections.map((section) => (
                <section className="arc-guide__section" key={section.heading}>
                  <h2>{section.heading}</h2>
                  <div className="arc-prose">{section.content}</div>
                </section>
              ))}

              {guide.faq?.length ? (
                <section className="arc-guide__section">
                  <h2>Preguntas frecuentes</h2>
                  <div className="arc-accordion">
                    {guide.faq.map((item) => (
                      <details className="arc-accordion__item" key={item.q}>
                        <summary className="arc-accordion__trigger">{item.q}</summary>
                        <div className="arc-accordion__content">{item.a}</div>
                      </details>
                    ))}
                  </div>
                </section>
              ) : null}

              <div className="arc-guide__cta">
                <div>
                  <div className="arc-eyebrow">▶ Siguiente paso</div>
                  <h2>¿Listo para elegir tu próxima pieza?</h2>
                  <p>
                    Revisa el catálogo completo o escríbenos por WhatsApp si
                    quieres que te ayudemos a escoger.
                  </p>
                </div>
                <div className="arc-btn-row">
                  <Link to="/categoria/peluches" className="arc-btn">
                    Ver peluches
                  </Link>
                  <Link to="/categoria/bolsos" className="arc-btn arc-btn--ghost">
                    Ver bolsos
                  </Link>
                  <Link to="/tienda" className="arc-btn arc-btn--ghost">
                    Ver catálogo
                  </Link>
                </div>
              </div>
            </div>
          </article>

          <section className="arc-guide-related">
            <div className="arc-section-head">
              <div>
                <div className="arc-eyebrow">▶ Más guías</div>
                <h2 className="arc-title">Sigue explorando</h2>
              </div>
              <Link to="/guias" className="arc-link-arrow">
                Ver todas
              </Link>
            </div>
            <div className="arc-guides-grid">
              {related.map((item) => (
                <article className="arc-guide-card" key={item.slug}>
                  <div className="arc-eyebrow">▶ {item.readingTime} de lectura</div>
                  <h2>{item.title}</h2>
                  <p>{item.description}</p>
                  <Link to={`/guias/${item.slug}`} className="arc-link-arrow">
                    Leer guía
                  </Link>
                </article>
              ))}
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
