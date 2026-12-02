import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { fetchFeaturedProducts, fetchProducts } from "../lib/products";
import { getMainImage } from "../lib/images";
import {
  formatMoney,
  formatProductMeta,
  formatTypes,
} from "../lib/format";
import HpBar from "./store/HpBar";
import PixelIcon from "./ui/PixelIcon";
import BsPrice from "./PriceBs";

function usePerView() {
  const query = "(min-width: 900px)";
  const [perView, setPerView] = useState(() =>
    typeof window !== "undefined" && window.matchMedia(query).matches ? 3 : 1
  );

  useEffect(() => {
    const media = window.matchMedia(query);
    const update = () => setPerView(media.matches ? 3 : 1);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return perView;
}

export default function Carousel() {
  const [products, setProducts] = useState([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const perView = usePerView();
  const touchStart = useRef(null);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const featured = await fetchFeaturedProducts(10);
        const list = featured.length >= 3 ? featured : await fetchProducts();
        if (mounted) setProducts(list);
      } catch {
        if (mounted) setProducts([]);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    setActive((current) => {
      if (products.length === 0) return 0;
      return Math.min(current, products.length - 1);
    });
  }, [products.length]);

  const visible = useMemo(() => {
    if (products.length === 0) return [];
    if (perView === 1) return [products[active]];
    const offsets = [-1, 0, 1];
    return offsets.map((offset) => {
      const index = (active + offset + products.length) % products.length;
      return products[index];
    });
  }, [products, active, perView]);

  const move = (direction) => {
    if (products.length <= 1) return;
    setActive((current) => (current + direction + products.length) % products.length);
  };

  const onTouchStart = (event) => {
    touchStart.current = event.touches[0]?.clientX ?? null;
  };

  const onTouchEnd = (event) => {
    if (touchStart.current === null) return;
    const end = event.changedTouches[0]?.clientX ?? touchStart.current;
    const delta = end - touchStart.current;
    touchStart.current = null;
    if (Math.abs(delta) < 45) return;
    move(delta < 0 ? 1 : -1);
  };

  if (loading) {
    return (
      <div className="arc-character-track">
        {[1, 2, 3].map((item) => (
          <div className="arc-skeleton arc-character-card" key={item} />
        ))}
      </div>
    );
  }

  if (products.length === 0) return null;

  return (
    <div className="arc-character-select">
      <div
        className={`arc-character-window arc-character-window--${perView}`}
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {visible.map((product, position) => {
          const isActive = perView === 1 ? true : position === 1;
          return (
            <article
              className={`arc-character-card${isActive ? " is-active" : " is-side"}`}
              key={`${product.id}-${position}`}
            >
              <Link to={`/producto/${product.slug}`} aria-label={`Ver ${product.name}`}>
                <div className="arc-character-card__frame">
                  <div className="arc-product-card__badges">
                    <span>
                      {product.model_3d_url && (
                        <span className="arc-badge arc-badge--cyan">3D/AR</span>
                      )}
                    </span>
                    <span>
                      {Number(product.stock) === 1 && (
                        <span className="arc-badge arc-badge--danger">¡Último!</span>
                      )}
                    </span>
                  </div>
                  <img
                    src={getMainImage(product)}
                    alt={product.name}
                    className="arc-character-card__image"
                    loading={isActive ? "eager" : "lazy"}
                    decoding="async"
                    onError={(event) => {
                      event.currentTarget.src = "/assets/placeholder.svg";
                    }}
                  />
                  <span className="arc-character-card__scan" aria-hidden="true" />
                </div>
                <div className="arc-character-card__dex" style={{ marginTop: 10 }}>
                  {formatProductMeta(product)}
                </div>
                <div className="arc-character-card__name">{product.name}</div>
                <div className="arc-character-card__meta">
                  <div>
                    <HpBar stock={product.stock} />
                    <div className="arc-character-card__price">
                      {formatMoney(product.price)}
                      <BsPrice usd={product.price} />
                    </div>
                    {product.category?.kind === "plush" && (
                      <div className="arc-character-card__types">
                        {formatTypes(product.types)}
                      </div>
                    )}
                  </div>
                  <span className="arc-badge arc-badge--cyan">Ver ítem</span>
                </div>
              </Link>
            </article>
          );
        })}
      </div>

      <div className="arc-carousel-controls">
        <button
          type="button"
          className="arc-carousel-arrow"
          onClick={() => move(-1)}
          disabled={products.length <= 1}
          aria-label="Anterior"
        >
          <PixelIcon name="arrowLeft" size={18} />
        </button>
        <span className="arc-carousel-index" aria-live="polite">
          {String(active + 1).padStart(2, "0")} / {String(products.length).padStart(2, "0")}
        </span>
        <button
          type="button"
          className="arc-carousel-arrow"
          onClick={() => move(1)}
          disabled={products.length <= 1}
          aria-label="Siguiente"
        >
          <PixelIcon name="arrowRight" size={18} />
        </button>
      </div>
    </div>
  );
}
