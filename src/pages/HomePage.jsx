import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import Carousel from "../components/Carousel";
import HomeHero from "../components/store/HomeHero";
import HomeStatusStrip from "../components/store/HomeStatusStrip";
import HomeCategories from "../components/store/HomeCategories";
import HomeSizes from "../components/store/HomeSizes";
import HomeSpotlight from "../components/store/HomeSpotlight";
import HomeQuest from "../components/store/HomeQuest";
import HomeNewsletter from "../components/store/HomeNewsletter";
import { useSettings } from "../context/SettingsContext";
import { useCategories } from "../context/CategoriesContext";
import { fetchProducts } from "../lib/products";
import { buildWhatsAppUrl } from "../lib/format";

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

  const plushProducts = useMemo(
    () => products.filter((product) => product.category?.kind === "plush"),
    [products]
  );

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    "¡Hola Pixel & Plush! Quiero información sobre un producto."
  );
  const seo = settings.seo || {};
  const seoTitle = seo.title || "Pixel & Plush | Peluches, bolsos y coleccionables";
  const seoDescription =
    seo.description ||
    "Peluches, bolsos y coleccionables para la comunidad geek y otaku. Modelos 3D/AR y envíos a toda Venezuela.";

  return (
    <div className="arc-app">
      <Helmet>
        <title>{seoTitle}</title>
        <meta name="description" content={seoDescription} />
        <link rel="canonical" href="https://pixelyplush.web.app/" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://pixelyplush.web.app/" />
        <meta property="og:title" content={seoTitle} />
        <meta property="og:description" content={seoDescription} />
        <meta property="og:image" content="https://pixelyplush.web.app/assets/pikachu.webp" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={seoTitle} />
        <meta name="twitter:description" content={seoDescription} />
        <meta name="twitter:image" content="https://pixelyplush.web.app/assets/pikachu.webp" />
      </Helmet>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "Organization",
                name: "Pixel & Plush",
                url: "https://pixelyplush.web.app/",
                logo: "https://pixelyplush.web.app/favicon.svg",
                sameAs: [`https://www.instagram.com/${settings.instagram || "pixelxplush"}/`],
              },
              {
                "@type": "WebSite",
                name: "Pixel & Plush",
                url: "https://pixelyplush.web.app/",
              },
            ],
          }),
        }}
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

        <HomeSizes products={plushProducts} loading={loading} />
        <HomeSpotlight product={spotlight} loading={loading} />
        <HomeQuest whatsappUrl={whatsappUrl} />
        <HomeNewsletter />
      </main>
    </div>
  );
}
