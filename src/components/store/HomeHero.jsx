import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import PixelIcon from "../ui/PixelIcon";
import { getMainImage } from "../../lib/images";
import { formatMoney, formatProductMeta } from "../../lib/format";
import BsPrice, { RefTag } from "../PriceBs";

const FALLBACK = {
  slug: "",
  name: "Pikachu",
  image: "/assets/pikachu.webp",
  pokedex_number: 25,
  size_cm: 25,
  category: { kind: "plush" },
  price: null,
};

export default function HomeHero({ settings, productCount, categoryCount, products = [] }) {
  const hero = settings.hero || {};
  const items = products.length > 0 ? products.slice(0, 6) : [FALLBACK];
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const reducedMotion = useMemo(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    []
  );

  useEffect(() => {
    if (reducedMotion || paused || items.length < 2) return undefined;
    const timer = window.setInterval(() => {
      setIndex((current) => (current + 1) % items.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [items.length, paused, reducedMotion]);

  useEffect(() => {
    if (index >= items.length) setIndex(0);
  }, [items.length, index]);

  const current = items[index] || items[0];
  const link = current.slug ? `/producto/${current.slug}` : "/tienda";
  const image = current.image || getMainImage(current) || "/assets/pikachu.webp";

  return (
    <section className="arc-hero">
      <div className="arc-hero__bg" aria-hidden="true">
        <span className="arc-hero__watermark">PIXEL &amp; PLUSH</span>
        <span className="arc-hero__star arc-hero__star--1">✦</span>
        <span className="arc-hero__star arc-hero__star--2">✧</span>
        <span className="arc-hero__star arc-hero__star--3">✦</span>
        <span className="arc-hero__sprite arc-hero__sprite--1"><PixelIcon name="pokeball" size={34} /></span>
        <span className="arc-hero__sprite arc-hero__sprite--2"><PixelIcon name="star" size={30} /></span>
        <span className="arc-hero__sprite arc-hero__sprite--3"><PixelIcon name="heart" size={28} /></span>
      </div>

      <div className="arc-container">
        <div className="arc-hero__grid">
          <div className="arc-hero__copy">
            <div className="arc-hero__badge">
              <span className="arc-badge arc-badge--cyan">
                {hero.badge || "NUEVA COLECCIÓN 2026"}
              </span>
            </div>
            <h1 className="arc-hero__title">
              {hero.title || "Abraza tu pasión."}{" "}
              <span className="arc-hero__accent">
                {hero.accent || "Colecciona leyendas."}
              </span>
            </h1>
            <p className="arc-hero__lead">
              {hero.subtitle ||
                "Peluches, bolsos y coleccionables para la comunidad geek y otaku. Envíos a toda Venezuela."}
            </p>
            <div className="arc-btn-row">
              <Link to="/tienda" className="arc-btn">
                <span aria-hidden="true">▶</span> Press start
              </Link>
              <Link to="/tienda?has3d=1" className="arc-btn arc-btn--ghost">
                Ver 3D/AR
              </Link>
            </div>
            <div className="arc-hero__stats">
              <div className="arc-stat">
                <span className="arc-stat__value">{productCount || 0}</span>
                <span className="arc-stat__label">Ítems disponibles</span>
              </div>
              <div className="arc-stat">
                <span className="arc-stat__value">{categoryCount || 2}</span>
                <span className="arc-stat__label">Categorías</span>
              </div>
              <div className="arc-stat">
                <span className="arc-stat__value">3D</span>
                <span className="arc-stat__label">Modelos y AR</span>
              </div>
              <div className="arc-stat">
                <span className="arc-stat__value">VE</span>
                <span className="arc-stat__label">Envíos nacionales</span>
              </div>
            </div>
          </div>

          <div
            className={`arc-hero__visual${paused ? " is-paused" : ""}`}
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
            onFocus={() => setPaused(true)}
            onBlur={() => setPaused(false)}
          >
            <div className="arc-hero__glow" aria-hidden="true" />
            <Link to={link} className="arc-hero__frame" aria-label={`Ver ${current.name}`}>
              <span className="arc-hero__floating arc-hero__floating--top">
                <span className="arc-badge arc-badge--cyan">3D/AR</span>
              </span>
              <span className="arc-hero__screen">
                <img
                  key={`${current.slug || "fallback"}-${index}`}
                  src={image}
                  alt={current.name}
                  className="arc-hero__image"
                  fetchPriority="high"
                  onError={(event) => {
                    event.currentTarget.src = "/assets/placeholder.svg";
                  }}
                />
                <span className="arc-hero__glitch" aria-hidden="true" />
                <span className="arc-hero__scan" aria-hidden="true" />
              </span>
              <span className="arc-hero__floating arc-hero__floating--bottom">
                <span className="arc-badge arc-badge--coin">
                  {current.pokedex_number
                    ? `N.º ${String(current.pokedex_number).padStart(3, "0")}`
                    : "NUEVO"}
                </span>
              </span>
              <span className="arc-hero__caption">
                <span>
                  <strong>{current.name}</strong>
                  <small>{formatProductMeta(current)}</small>
                </span>
                {current.price ? (
                  <span className="arc-hero__price">
                    <span className="arc-price-line">
                      {formatMoney(current.price)}
                      <RefTag />
                    </span>
                    <BsPrice usd={current.price} />
                  </span>
                ) : null}
              </span>
            </Link>
            <div className="arc-hero__dots" role="tablist" aria-label="Productos destacados">
              {items.map((item, dotIndex) => (
                <button
                  key={`${item.slug || "fallback"}-dot`}
                  type="button"
                  className={`arc-hero__dot${dotIndex === index ? " is-active" : ""}`}
                  onClick={() => setIndex(dotIndex)}
                  aria-label={`Ver ${item.name}`}
                  aria-selected={dotIndex === index}
                  role="tab"
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="arc-hero__ticker" aria-hidden="true">
        <span>
          ENVÍOS NACIONALES ✦ 3D/AR ✦ PELUCHES ✦ BOLSOS ✦ COLECCIONABLES ✦ PIXEL &amp; PLUSH ✦
          ENVÍOS NACIONALES ✦ 3D/AR ✦ PELUCHES ✦ BOLSOS ✦ COLECCIONABLES ✦ PIXEL &amp; PLUSH ✦
        </span>
      </div>
    </section>
  );
}
