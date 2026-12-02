import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Model3DViewer from "../components/Model3DViewer";
import ProductCard from "../components/ProductCard";
import HpBar from "../components/store/HpBar";
import PixelIcon from "../components/ui/PixelIcon";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { fetchProductBySlug, fetchRelatedProducts } from "../lib/products";
import { getAllImages, getMainImage } from "../lib/images";
import {
  buildWhatsAppUrl,
  formatMoney,
  formatPokedex,
  formatSize,
  formatTypes,
} from "../lib/format";

export default function ProductPage() {
  const { slug } = useParams();
  const { addToCart } = useCart();
  const { settings } = useSettings();
  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentIndex, setCurrentIndex] = useState(0);
  const [show3d, setShow3d] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    setError("");
    fetchProductBySlug(slug)
      .then((data) => {
        if (!mounted) return;
        setProduct(data);
        setCurrentIndex(data?.main_image_index ?? 0);
        if (data) {
          fetchRelatedProducts(data).then((items) => {
            if (mounted) setRelated(items);
          });
        }
      })
      .catch(() => {
        if (mounted) setError("No pudimos cargar este ítem.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [slug]);

  const images = useMemo(() => (product ? getAllImages(product) : []), [product]);
  const image = images[currentIndex] || getMainImage(product);
  const soldOut = Number(product?.stock) <= 0;
  const has3d = Boolean(product?.model_3d_url);

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    `¡Hola Pixel & Plush! Quiero información sobre ${product?.name || "un peluche"} ${
      product?.size_cm ? `${product.size_cm}cm` : ""
    } (${formatMoney(product?.price)}).`
  );

  const handleAdd = () => {
    if (!product || soldOut) return;
    addToCart(product);
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1600);
  };

  if (loading) {
    return (
      <div className="arc-app">
        <main className="arc-main arc-container arc-page">
          <div className="arc-skeleton" style={{ minHeight: 420 }} />
        </main>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="arc-app">
        <main className="arc-main arc-container arc-page">
          <div className="arc-empty">
            <div className="arc-empty__icon" aria-hidden="true">▣</div>
            <h3>Ítem no encontrado</h3>
            <p>Ese peluche no está disponible o el enlace cambió.</p>
            <Link to="/tienda" className="arc-btn arc-btn--sm">
              Volver al catálogo
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: `${product.name}${product.size_cm ? ` ${product.size_cm}cm` : ""}`,
    description: product.description,
    image: images,
    sku: product.slug,
    brand: { "@type": "Brand", name: "Pixel & Plush" },
    offers: {
      "@type": "Offer",
      priceCurrency: "USD",
      price: Number(product.price).toFixed(2),
      availability: soldOut
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
      url: `https://pixelyplush.web.app/producto/${product.slug}`,
    },
  };

  return (
    <div className="arc-app">
      <Helmet>
        <title>{`${product.name}${product.size_cm ? ` ${product.size_cm}cm` : ""} | Pixel & Plush`}</title>
        <meta
          name="description"
          content={product.description || `Compra ${product.name} en Pixel & Plush.`}
        />
        <link
          rel="canonical"
          href={`https://pixelyplush.web.app/producto/${product.slug}`}
        />
        <meta property="og:type" content="product" />
        <meta property="og:title" content={`${product.name}${product.size_cm ? ` ${product.size_cm}cm` : ""} | Pixel & Plush`} />
        <meta
          property="og:description"
          content={product.description || `Compra ${product.name} en Pixel & Plush.`}
        />
        <meta property="og:image" content={image} />
        <meta property="og:url" content={`https://pixelyplush.web.app/producto/${product.slug}`} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={`${product.name} | Pixel & Plush`} />
        <meta name="twitter:description" content={product.description || `Compra ${product.name} en Pixel & Plush.`} />
        <meta name="twitter:image" content={image} />
      </Helmet>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <main className="arc-main">
        <div className="arc-container arc-product-page">
          <nav className="arc-breadcrumbs" aria-label="Migas de pan">
            <Link to="/">Inicio</Link>
            <span>/</span>
            <Link to="/tienda">Tienda</Link>
            <span>/</span>
            <span>{product.name}</span>
          </nav>

          <div className="arc-product-detail">
            <div className="arc-gallery">
              <div className="arc-gallery__main">
                {show3d && has3d ? (
                  <div style={{ width: "100%", height: "min(60vh, 560px)" }}>
                    <Model3DViewer
                      src={product.model_3d_url}
                      alt={`Modelo 3D de ${product.name}`}
                    />
                  </div>
                ) : (
                  <img
                    src={image}
                    alt={product.name}
                    className="arc-gallery__image"
                    onError={(event) => {
                      event.currentTarget.src = "/assets/pikachu.webp";
                    }}
                  />
                )}
              </div>
              {images.length > 1 && (
                <div className="arc-gallery__thumbs">
                  {images.map((url, index) => (
                    <button
                      type="button"
                      key={url}
                      className={`arc-gallery__thumb${index === currentIndex ? " is-active" : ""}`}
                      onClick={() => {
                        setCurrentIndex(index);
                        setShow3d(false);
                      }}
                      aria-label={`Ver imagen ${index + 1}`}
                    >
                      <img src={url} alt="" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="arc-product-info">
              <div className="arc-product-info__dex">
                {formatPokedex(product.pokedex_number)} · {formatTypes(product.types)}
              </div>
              <h1 className="arc-product-info__name">{product.name}</h1>
              <div className="arc-product-info__types">
                <span className="arc-badge">{formatSize(product.size_cm)}</span>
                {has3d && <span className="arc-badge arc-badge--cyan">3D/AR</span>}
                {product.featured && <span className="arc-badge arc-badge--coin">Destacado</span>}
              </div>
              <div className="arc-product-info__price">{formatMoney(product.price)}</div>
              <div className="arc-product-info__stock">
                <HpBar stock={product.stock} />
                <span className="arc-muted">
                  {soldOut
                    ? "Agotado por ahora"
                    : Number(product.stock) === 1
                      ? "Última unidad disponible"
                      : `${product.stock} unidades disponibles`}
                </span>
              </div>
              <p className="arc-product-info__desc">
                {product.description ||
                  "Peluche seleccionado por Pixel & Plush. Revisa tamaño, materiales y disponibilidad antes de elegir."}
              </p>

              <div className="arc-product-info__actions">
                {has3d && (
                  <button
                    type="button"
                    className="arc-btn arc-btn--ghost"
                    onClick={() => {
                      setShow3d((prev) => !prev);
                      setAdded(false);
                    }}
                  >
                    {show3d ? "Ver fotos" : "Inspeccionar 3D"}
                  </button>
                )}
                <button
                  type="button"
                  className="arc-btn"
                  onClick={handleAdd}
                  disabled={soldOut}
                >
                  <PixelIcon name="pokeball" size={16} />
                  {soldOut ? "Agotado" : added ? "✓ Agregado" : "¡Yo te elijo!"}
                </button>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="arc-btn arc-btn--whatsapp"
                >
                  ¿Continuar? ▶ WhatsApp
                </a>
              </div>

              <div className="arc-product-info__trust">
                <span>■ Envíos nacionales por MRW, Tealca, Zoom o Domesa.</span>
                <span>■ Delivery en Maracaibo con costo según zona.</span>
                <span>■ Pago Móvil, Zelle, Binance, efectivo o transferencia.</span>
                <span>■ Te ayudamos por WhatsApp antes y después de tu compra.</span>
              </div>

              <div className="arc-accordion">
                <details className="arc-accordion__item">
                  <summary className="arc-accordion__trigger">Materiales y cuidado</summary>
                  <div className="arc-accordion__content">
                    Superficie suave, ideal para colección y abrazos. Limpia con
                    paño húmedo y seca al aire. Evita exposición directa al sol.
                  </div>
                </details>
                <details className="arc-accordion__item">
                  <summary className="arc-accordion__trigger">Envío y entrega</summary>
                  <div className="arc-accordion__content">
                    Preparamos tu pedido y coordinamos la agencia o el delivery
                    por WhatsApp. El costo de envío se confirma según tu ciudad
                    o zona.
                  </div>
                </details>
              </div>
            </div>
          </div>

          {related.length > 0 && (
            <section className="arc-related">
              <div className="arc-section-head">
                <div>
                  <div className="arc-eyebrow">▶ Otros ítems</div>
                  <h2 className="arc-title">También te puede gustar</h2>
                </div>
                <Link to="/tienda" className="arc-link-arrow">
                  Ver catálogo
                </Link>
              </div>
              <div className="arc-products">
                {related.map((item) => (
                  <ProductCard key={item.id} product={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
