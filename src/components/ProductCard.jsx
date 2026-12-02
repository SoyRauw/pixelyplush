import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { getMainImage } from "../lib/images";
import { formatMoney, formatPokedex, formatSize, formatTypes } from "../lib/format";
import HpBar from "./store/HpBar";
import PixelIcon from "./ui/PixelIcon";

export default function ProductCard({ product, priority = false }) {
  const { addToCart } = useCart();
  const soldOut = Number(product.stock) <= 0;
  const lastOne = Number(product.stock) === 1;
  const image = getMainImage(product);

  const handleAdd = (event) => {
    event.preventDefault();
    event.stopPropagation();
    addToCart(product);
  };

  return (
    <article className={`arc-product-card${soldOut ? " arc-product-card--sold-out" : ""}`}>
      <Link
        to={`/producto/${product.slug}`}
        className="arc-product-card__image-wrap"
        aria-label={`Ver ${product.name}`}
      >
        <div className="arc-product-card__badges">
          <span>
            {product.model_3d_url && <span className="arc-badge arc-badge--cyan">3D/AR</span>}
            {product.featured && (
              <span className="arc-badge arc-badge--coin" style={{ marginLeft: 4 }}>
                Destacado
              </span>
            )}
          </span>
          <span>
            {soldOut && <span className="arc-badge arc-badge--danger">Agotado</span>}
            {lastOne && !soldOut && (
              <span className="arc-badge arc-badge--danger">¡Último!</span>
            )}
          </span>
        </div>
        <img
          src={image}
          alt={product.name}
          className="arc-product-card__image"
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onError={(event) => {
            event.currentTarget.src = "/assets/pikachu.webp";
          }}
        />
      </Link>

      <div className="arc-product-card__body">
        <div className="arc-product-card__dex">
          {formatPokedex(product.pokedex_number)} · {formatSize(product.size_cm)}
        </div>
        <Link to={`/producto/${product.slug}`} className="arc-product-card__name">
          {product.name}
        </Link>
        <div className="arc-product-card__meta">
          <span>{formatTypes(product.types)}</span>
          <HpBar stock={product.stock} />
        </div>
        <div className="arc-product-card__price">
          {formatMoney(product.price)}
          <small>USD</small>
        </div>
        <div className="arc-product-card__actions">
          <button
            type="button"
            className="arc-btn arc-btn--block"
            onClick={handleAdd}
            disabled={soldOut}
          >
            <PixelIcon name="pokeball" size={14} />
            {soldOut ? "Agotado" : "¡Yo te elijo!"}
          </button>
        </div>
      </div>
    </article>
  );
}
