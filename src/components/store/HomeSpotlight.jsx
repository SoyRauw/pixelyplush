import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import Model3DViewer from "../Model3DViewer";
import { getMainImage } from "../../lib/images";
import { formatMoney, formatProductMeta } from "../../lib/format";
import BsPrice, { RefTag } from "../PriceBs";
import { SpotlightSkeleton } from "../ui/Skeletons";

export default function HomeSpotlight({ product, loading = false }) {
  const sectionRef = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || !product || inView) return undefined;
    if (typeof IntersectionObserver === "undefined") {
      setInView(true);
      return undefined;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [inView, product]);

  if (loading) {
    return (
      <section className="arc-section arc-section--panel" ref={sectionRef}>
        <div className="arc-container">
          <SpotlightSkeleton />
        </div>
      </section>
    );
  }

  if (!product) return null;
  const image = getMainImage(product);
  const can3d = Boolean(product.model_3d_url);

  return (
    <section className="arc-section arc-section--panel" ref={sectionRef}>
      <div className="arc-container">
        <div className="arc-lore arc-spotlight">
          <div className="arc-spotlight__stage">
            <div className="arc-spotlight__frame">
              {can3d && inView ? (
                <Model3DViewer
                  src={product.model_3d_url}
                  alt={`Modelo 3D de ${product.name}`}
                  poster={image}
                  className="arc-spotlight__viewer"
                />
              ) : (
                <img
                  src={image}
                  alt={product.name}
                  className="arc-spotlight__poster"
                  loading="lazy"
                  onError={(event) => {
                    event.currentTarget.src = "/assets/placeholder.svg";
                  }}
                />
              )}
              <span className="arc-spotlight__badge">
                {can3d ? "3D/AR · GIRA CON EL MOUSE" : "VISTA DEL PRODUCTO"}
              </span>
              <span className="arc-spotlight__scan" aria-hidden="true" />
            </div>
          </div>

          <div className="arc-lore__box">
            <div className="arc-eyebrow">▶ Pantalla de inspección</div>
            <h2>Míralo desde todos los ángulos</h2>
            <p>
              {can3d
                ? `${product.name} ya está girando en 3D. Arrástralo para verlo completo o ábrelo en tu espacio con AR.`
                : `${product.name} está listo para tu colección. Abre su ficha para ver fotos, detalles y disponibilidad.`}
            </p>
            <div className="arc-spotlight__info">
              <span>{formatProductMeta(product)}</span>
              <strong>
                <span className="arc-price-line">
                  {formatMoney(product.price)}
                  <RefTag />
                </span>
                <BsPrice usd={product.price} />
              </strong>
            </div>
            <div className="arc-btn-row" style={{ marginTop: 18 }}>
              <Link to={`/producto/${product.slug}`} className="arc-btn">
                Inspeccionar ficha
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
