import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";
import Model3DViewer from "../components/Model3DViewer";
import ProductCard from "../components/ProductCard";
import HpBar from "../components/store/HpBar";
import PixelIcon from "../components/ui/PixelIcon";
import { ProductDetailSkeleton } from "../components/ui/Skeletons";
import BsPrice, { RefTag } from "../components/PriceBs";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { fetchProductBySlug, fetchRelatedProducts } from "../lib/products";
import { getAllImages, getMainImage } from "../lib/images";
import {
  buildWhatsAppUrl,
  formatMoney,
  formatPokedex,
  formatProductMeta,
  formatSize,
  formatTypes,
} from "../lib/format";
import {
  formatFieldValue,
  getCategoryFields,
  getProductFieldValue,
  hasFieldValue,
} from "../lib/categoryFields";
import Seo from "../components/Seo";
import {
  SITE_URL,
  absoluteUrl,
  buildBreadcrumbJsonLd,
  productSeoDescription,
  productSeoTitle,
} from "../lib/seo";
import { toGaItems, trackEvent } from "../lib/analytics";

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
  const categoryFields = useMemo(
    () => (product ? getCategoryFields(product.category) : []),
    [product]
  );
  const image = images[currentIndex] || getMainImage(product);
  const soldOut = Number(product?.stock) <= 0;
  const has3d = Boolean(product?.model_3d_url);
  const hasCategoryField = (key) => categoryFields.some((field) => field.key === key);
  const hasSize = hasCategoryField("size_cm") && Boolean(product?.size_cm);
  const headingBits = [];
  if (hasCategoryField("pokedex_number") && product?.pokedex_number) {
    headingBits.push(formatPokedex(product.pokedex_number));
  }
  if (hasCategoryField("types") && (product?.types || []).length > 0) {
    headingBits.push(formatTypes(product.types));
  }
  const headingMeta = headingBits.length > 0 ? headingBits.join(" · ") : formatProductMeta(product);
  const detailFields = categoryFields.filter(
    (field) =>
      !["pokedex_number", "types", "size_cm"].includes(field.key) &&
      hasFieldValue(getProductFieldValue(product, field))
  );
  const productTitle = `${product?.name || ""}${
    hasSize ? ` ${product.size_cm}cm` : ""
  }`;
  const pageTitle = productSeoTitle(product);
  const pageDescription = productSeoDescription(product);

  useEffect(() => {
    if (!product) return;
    trackEvent("view_item", {
      currency: "USD",
      value: Number(product.price) || 0,
      items: toGaItems([product]),
    });
  }, [product]);

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    `¡Hola Pixel & Plush! Quiero información sobre ${product?.name || "un producto"} ${
      hasSize ? `${product.size_cm}cm` : ""
    } (${formatMoney(product?.price)} REF).`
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
        <main className="arc-main">
          <div className="arc-container arc-product-page">
            <ProductDetailSkeleton />
          </div>
        </main>
      </div>
    );
  }

  if (error || !product) {
    return (
      <div className="arc-app">
        <Seo
          title="Producto no encontrado | Pixel & Plush"
          description="El producto que buscas no está disponible o cambió de enlace."
          path="/tienda"
          noindex
          canonical={false}
        />
        <main className="arc-main arc-container arc-page">
          <div className="arc-empty">
            <div className="arc-empty__icon" aria-hidden="true">▣</div>
            <h3>Producto no encontrado</h3>
            <p>Ese producto no está disponible o el enlace cambió.</p>
            <Link to="/tienda" className="arc-btn arc-btn--sm">
              Volver al catálogo
            </Link>
          </div>
        </main>
      </div>
    );
  }

  const path = `/producto/${product.slug}`;
  const canonicalUrl = absoluteUrl(path);
  const breadcrumbs = [
    { name: "Inicio", path: "/" },
    { name: "Tienda", path: "/tienda" },
    ...(product.category
      ? [{ name: product.category.name, path: `/categoria/${product.category.slug}` }]
      : []),
    { name: product.name, path },
  ];
  const additionalProperties = categoryFields
    .filter(
      (field) =>
        !["material", "color", "size_cm", "weight_grams"].includes(field.key)
    )
    .map((field) => {
      const value = getProductFieldValue(product, field);
      if (!hasFieldValue(value)) return null;
      return {
        "@type": "PropertyValue",
        name: field.label,
        value: formatFieldValue(field, value),
      };
    })
    .filter(Boolean);

  const productJsonLd = {
    "@type": "Product",
    "@id": `${canonicalUrl}#product`,
    name: productTitle,
    description: pageDescription,
    image: images,
    sku: product.sku || product.slug,
    category: product.category?.name || "Coleccionables",
    brand: { "@type": "Brand", name: "Pixel & Plush" },
    url: canonicalUrl,
    ...(product.material ? { material: product.material } : {}),
    ...(product.color ? { color: product.color } : {}),
    ...(hasSize ? { size: `${product.size_cm} cm` } : {}),
    ...(product.weight_grams
      ? {
          weight: {
            "@type": "QuantitativeValue",
            value: Number(product.weight_grams),
            unitCode: "GRM",
          },
        }
      : {}),
    ...(additionalProperties.length
      ? { additionalProperty: additionalProperties }
      : {}),
    offers: {
      "@type": "Offer",
      priceCurrency: "USD",
      price: Number(product.price).toFixed(2),
      availability: soldOut
        ? "https://schema.org/OutOfStock"
        : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      url: canonicalUrl,
      seller: {
        "@type": "Organization",
        name: "Pixel & Plush",
        url: `${SITE_URL}/`,
      },
    },
  };

  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [productJsonLd, buildBreadcrumbJsonLd(breadcrumbs)],
  };

  return (
    <div className="arc-app">
      <Seo
        title={pageTitle}
        description={pageDescription}
        path={path}
        image={image}
        imageAlt={`${product.name}${hasSize ? ` ${product.size_cm} cm` : ""} - Pixel & Plush`}
        type="product"
      >
        <meta property="product:price:amount" content={Number(product.price).toFixed(2)} />
        <meta property="product:price:currency" content="USD" />
        <meta property="product:availability" content={soldOut ? "out of stock" : "in stock"} />
        <meta property="product:retailer_item_id" content={product.sku || product.slug} />
        {image ? <link rel="preload" as="image" href={image} /> : null}
      </Seo>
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
            {product.category && (
              <>
                <span>/</span>
                <Link to={`/categoria/${product.category.slug}`}>{product.category.name}</Link>
              </>
            )}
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
                      poster={image}
                    />
                  </div>
                ) : (
                  <img
                    src={image}
                    alt={`${product.name}${hasSize ? ` ${product.size_cm} cm` : ""} - ${product.category?.name || "Pixel & Plush"}`}
                    className="arc-gallery__image"
                    loading="eager"
                    fetchPriority="high"
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.src = "/assets/placeholder.svg";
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
              <div className="arc-product-info__dex">{headingMeta}</div>
              <h1 className="arc-product-info__name">{product.name}</h1>
              <div className="arc-product-info__types">
                {hasSize && (
                  <span className="arc-badge">{formatSize(product.size_cm)}</span>
                )}
                {product.category && <span className="arc-badge">{product.category.name}</span>}
                {has3d && <span className="arc-badge arc-badge--cyan">3D/AR</span>}
                {product.featured && <span className="arc-badge arc-badge--coin">Destacado</span>}
              </div>
              <div className="arc-product-info__price">
                {formatMoney(product.price)}
                <RefTag />
                <BsPrice usd={product.price} />
              </div>
              <div className="arc-product-info__stock">
                <HpBar stock={product.stock} />
                <span className="arc-muted">
                  {soldOut
                    ? "Agotado por ahora · escríbenos para avisarte"
                    : Number(product.stock) === 1
                      ? "Última unidad disponible"
                      : `${product.stock} unidades disponibles`}
                </span>
              </div>
              <p className="arc-product-info__desc">
                {product.description ||
                  "Producto seleccionado por Pixel & Plush. Revisa materiales, medidas y disponibilidad antes de elegir."}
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
                    data-sound="open"
                  >
                    {show3d ? "Ver fotos" : "Inspeccionar 3D"}
                  </button>
                )}
                <button
                  type="button"
                  className="arc-btn"
                  onClick={handleAdd}
                  disabled={soldOut}
                  data-sound="add"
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
                {detailFields.length > 0 && (
                  <details className="arc-accordion__item">
                    <summary className="arc-accordion__trigger">Detalles del producto</summary>
                    <div className="arc-accordion__content">
                      <div className="arc-detail-list">
                        {detailFields.map((field) => (
                          <span key={field.key}>
                            <strong>{field.label}:</strong>{" "}
                            {formatFieldValue(field, getProductFieldValue(product, field))}
                          </span>
                        ))}
                        {product.sku && <span><strong>SKU:</strong> {product.sku}</span>}
                      </div>
                    </div>
                  </details>
                )}
                <details className="arc-accordion__item">
                  <summary className="arc-accordion__trigger">Materiales y cuidado</summary>
                  <div className="arc-accordion__content">
                    {product.material
                      ? `Material: ${product.material}. Limpia con paño húmedo y seca al aire. Evita exposición directa al sol.`
                      : "Superficie suave, ideal para colección y uso diario. Limpia con paño húmedo y seca al aire. Evita exposición directa al sol."}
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
