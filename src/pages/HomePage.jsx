import { useEffect, useMemo, useState } from "react";
import Carousel from "../components/Carousel";
import HomeHero from "../components/store/HomeHero";
import HomeStatusStrip from "../components/store/HomeStatusStrip";
import HomeCategories from "../components/store/HomeCategories";
import HomeSizes from "../components/store/HomeSizes";
import HomeSpotlight from "../components/store/HomeSpotlight";
import HomeGuides from "../components/store/HomeGuides";
import HomeQuest from "../components/store/HomeQuest";
import HomeNewsletter from "../components/store/HomeNewsletter";
import { useSettings } from "../context/SettingsContext";
import { useCategories } from "../context/CategoriesContext";
import { fetchProducts } from "../lib/products";
import { buildWhatsAppUrl } from "../lib/format";
import Seo from "../components/Seo";
import { SITE_URL, buildStoreJsonLd } from "../lib/seo";

export default function HomePage() {
  const { settings } = useSettings();
  const { categories } = useCategories();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);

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

  const spotlight = useMemo(
    () =>
      products.find(
        (product) => product.model_3d_url && Number(product.stock) > 0
      ) || products[0],
    [products]
  );

  const heroProducts = useMemo(() => {
    const featured = products.filter((product) => product.featured);
    const rest = products.filter((product) => !product.featured);
    return [...featured, ...rest].slice(0, 6);
  }, [products]);

  const sizedProducts = useMemo(
    () => products.filter((product) => Number(product.size_cm) > 0),
    [products]
  );

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    "¡Hola Pixel & Plush! Quiero información sobre un producto."
  );
  const seo = settings.seo || {};
  const seoTitle = seo.title || "Peluches y bolsos geek en Venezuela | Pixel & Plush";
  const seoDescription =
    seo.description ||
    "Peluches, bolsos y coleccionables geek en Maracaibo y con envíos a toda Venezuela. Stock real, fotos reales y atención por WhatsApp.";

  const homeJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: "Pixel & Plush",
        url: `${SITE_URL}/`,
        logo: `${SITE_URL}/favicon.svg`,
        sameAs: [`https://www.instagram.com/${settings.instagram || "pixelxplush"}/`],
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: "Pixel & Plush",
        url: `${SITE_URL}/`,
        inLanguage: "es-VE",
        publisher: { "@id": `${SITE_URL}/#organization` },
      },
      buildStoreJsonLd(settings),
    ],
  };

  return (
    <div className="arc-app">
      <Seo
        title={seoTitle}
        description={seoDescription}
        path="/"
        imageAlt="Pixel & Plush"
      >
        <link rel="preload" as="image" href="/assets/pikachu.webp" />
      </Seo>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(homeJsonLd) }}
      />

      <main className="arc-main">
        <HomeHero
          settings={settings}
          productCount={products.length}
          categoryCount={categories.length}
          products={heroProducts}
        />
        <HomeStatusStrip />

        <HomeCategories products={products} loading={loading} />

        <section className="arc-section">
          <div className="arc-container">
            <div className="arc-section-head">
              <div>
                <div className="arc-eyebrow">▶ Selección de personaje</div>
                <h2 className="arc-title">Elige tu compañero</h2>
                <p className="arc-subtitle">
                  Usa las flechas, compara y encuentra la pieza que se siente como tuya.
                </p>
              </div>
            </div>
            <Carousel />
          </div>
        </section>

        <HomeSizes products={sizedProducts} loading={loading} />
        <HomeSpotlight product={spotlight} loading={loading} />
        <HomeGuides />
        <HomeQuest whatsappUrl={whatsappUrl} />
        <HomeNewsletter />
      </main>
    </div>
  );
}
