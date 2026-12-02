import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Carousel from "../components/Carousel";
import HomeHero from "../components/store/HomeHero";
import HomeStatusStrip from "../components/store/HomeStatusStrip";
import HomeFeatured from "../components/store/HomeFeatured";
import HomeSizes from "../components/store/HomeSizes";
import HomeSpotlight from "../components/store/HomeSpotlight";
import HomeQuest from "../components/store/HomeQuest";
import HomeLore from "../components/store/HomeLore";
import HomeNewsletter from "../components/store/HomeNewsletter";
import { useSettings } from "../context/SettingsContext";
import { fetchProducts } from "../lib/products";
import { buildWhatsAppUrl } from "../lib/format";

export default function HomePage() {
  const { settings } = useSettings();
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

  const featured = useMemo(() => {
    const marked = products.filter((product) => product.featured);
    return (marked.length >= 4 ? marked : products).slice(0, 8);
  }, [products]);

  const spotlight = useMemo(
    () =>
      products.find(
        (product) => product.model_3d_url && Number(product.stock) > 0
      ) || products[0],
    [products]
  );

  const pikachu = useMemo(
    () => products.find((product) => product.slug === "pikachu-25cm"),
    [products]
  );

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    "¡Hola Pixel & Plush! Quiero información sobre un peluche."
  );

  return (
    <div className="arc-app">
      <Helmet>
        <title>Pixel &amp; Plush | Peluches Pokémon de colección</title>
        <meta
          name="description"
          content="Peluches Pokémon de colección, modelos 3D/AR y envíos a toda Venezuela. Colecciona, regala y abraza tu pasión."
        />
        <link rel="canonical" href="https://pixelyplush.web.app/" />
        <meta property="og:type" content="website" />
        <meta property="og:url" content="https://pixelyplush.web.app/" />
        <meta property="og:title" content="Pixel & Plush | Peluches Pokémon de colección" />
        <meta property="og:description" content="Peluches Pokémon de colección, modelos 3D/AR y envíos a toda Venezuela." />
        <meta property="og:image" content="https://pixelyplush.web.app/assets/pikachu.webp" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Pixel & Plush | Peluches Pokémon de colección" />
        <meta name="twitter:description" content="Peluches Pokémon de colección, modelos 3D/AR y envíos a toda Venezuela." />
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
          pikachuSlug={pikachu?.slug}
        />
        <HomeStatusStrip />

        <section className="arc-section">
          <div className="arc-container">
            <div className="arc-section-head">
              <div>
                <div className="arc-eyebrow">▶ Selección de personaje</div>
                <h2 className="arc-title">Elige tu compañero</h2>
                <p className="arc-subtitle">
                  Desliza, compara y encuentra el peluche que se siente como
                  tuyo.
                </p>
              </div>
              <Link to="/tienda" className="arc-link-arrow">
                Ver todos los ítems
              </Link>
            </div>
            <Carousel />
          </div>
        </section>

        <HomeFeatured products={featured} loading={loading} />
        <HomeSizes products={products} />
        <HomeSpotlight product={spotlight} />
        <HomeQuest whatsappUrl={whatsappUrl} />
        <HomeLore settings={settings} />
        <HomeNewsletter />
      </main>
    </div>
  );
}
