import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { fetchFeaturedProducts, fetchProducts } from "../lib/products";
import { getMainImage } from "../lib/images";
import { formatMoney, formatPokedex, formatSize } from "../lib/format";
import HpBar from "./store/HpBar";
import PixelIcon from "./ui/PixelIcon";

export default function Carousel() {
  const [products, setProducts] = useState([]);
  const [active, setActive] = useState(0);
  const [loading, setLoading] = useState(true);
  const trackRef = useRef(null);
  const cardRefs = useRef([]);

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

  const scrollToCard = (index) => {
    const card = cardRefs.current[index];
    const track = trackRef.current;
    if (!card || !track) return;
    const left = card.offsetLeft - track.offsetLeft - 4;
    track.scrollTo({ left, behavior: "smooth" });
    setActive(index);
  };

  const move = (direction) => {
    if (products.length === 0) return;
    const next = Math.min(Math.max(0, active + direction), products.length - 1);
    scrollToCard(next);
  };

  const handleScroll = () => {
    const track = trackRef.current;
    if (!track) return;
    const center = track.scrollLeft + track.clientWidth / 2;
    let closest = 0;
    let min = Infinity;
    cardRefs.current.forEach((card, index) => {
      if (!card) return;
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const distance = Math.abs(cardCenter - center);
      if (distance < min) {
        min = distance;
        closest = index;
      }
    });
    setActive(closest);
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
        className="arc-character-track"
        ref={trackRef}
        onScroll={handleScroll}
        aria-label="Selecciona tu peluche"
      >
        {products.map((product, index) => (
          <article
            className={`arc-character-card${index === active ? " is-active" : ""}`}
            key={product.id}
            ref={(element) => {
              cardRefs.current[index] = element;
            }}
          >
            <Link to={`/producto/${product.slug}`} aria-label={`Ver ${product.name}`}>
              <div style={{ position: "relative" }}>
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
                  loading={index < 3 ? "eager" : "lazy"}
                  decoding="async"
                  onError={(event) => {
                    event.currentTarget.src = "/assets/pikachu.webp";
                  }}
                />
              </div>
              <div className="arc-character-card__dex" style={{ marginTop: 10 }}>
                {formatPokedex(product.pokedex_number)} · {formatSize(product.size_cm)}
              </div>
              <div className="arc-character-card__name">{product.name}</div>
              <div className="arc-character-card__meta">
                <div>
                  <HpBar stock={product.stock} />
                  <div className="arc-character-card__price">
                    {formatMoney(product.price)}
                  </div>
                </div>
                <span className="arc-badge arc-badge--cyan">Ver ítem</span>
              </div>
            </Link>
          </article>
        ))}
      </div>

      <div className="arc-carousel-controls">
        <button
          type="button"
          className="arc-carousel-arrow"
          onClick={() => move(-1)}
          disabled={active === 0}
          aria-label="Anterior"
        >
          <PixelIcon name="arrowLeft" size={18} />
        </button>
        <span className="arc-carousel-index">
          {String(active + 1).padStart(2, "0")} / {String(products.length).padStart(2, "0")}
        </span>
        <button
          type="button"
          className="arc-carousel-arrow"
          onClick={() => move(1)}
          disabled={active === products.length - 1}
          aria-label="Siguiente"
        >
          <PixelIcon name="arrowRight" size={18} />
        </button>
      </div>
    </div>
  );
}
