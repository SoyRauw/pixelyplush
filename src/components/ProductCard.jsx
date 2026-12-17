import { Link } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { getMainImage } from "../lib/images";
import {
  formatMoney,
  formatProductMeta,
  formatTypes,
  formatWeight,
} from "../lib/format";
import HpBar from "./store/HpBar";
import PixelIcon from "./ui/PixelIcon";
import BsPrice, { RefTag } from "./PriceBs";
import { getCategoryFields } from "../lib/categoryFields";
import { toGaItems, trackEvent } from "../lib/analytics";

export default function ProductCard({ product, priority = false }) {
  const { addToCart } = useCart();
  const soldOut = Number(product.stock) <= 0;
  const lastOne = Number(product.stock) === 1;
  const image = getMainImage(product);
  const categoryFields = getCategoryFields(product.category);
  const hasTypesField = categoryFields.some((field) => field.key === "types");
  const hasMeasurementsField = categoryFields.some((field) =>
    ["dimensions", "weight_grams"].includes(field.key)
  );
  const secondaryMeta =
    hasTypesField && (product.types || []).length > 0
      ? formatTypes(product.types)
      : hasMeasurementsField
        ? [product.dimensions, formatWeight(product.weight_grams)]
            .filter(Boolean)
            .join(" · ") || product.category?.name || "Producto"
        : product.category?.name || "Producto";

  const handleAdd = (event) => {
    event.preventDefault();
    event.stopPropagation();
    addToCart(product);
  };

  return (
    <article className={`arc-product-card${soldOut ? " arc-product-card--sold-out" : ""}`}>
      <Link
        to={`/producto/${product.slug}`}
        className="arc-product-card__overlay"
        aria-label={`Ver ${product.name}`}
        onClick={() =>
          trackEvent("select_item", {
            item_list_name: product.category?.name || "Catálogo",
            items: toGaItems([product]),
          })
        }
      />

      <div className="arc-product-card__image-wrap">
        <img
          src={image}
          alt={product.name}
          className="arc-product-card__image"
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority ? "high" : "auto"}
          decoding="async"
          onError={(event) => {
            event.currentTarget.src = "/assets/placeholder.svg";
          }}
        />
        <div className="arc-product-card__badges arc-product-card__badges--flow">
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
      </div>

      <div className="arc-product-card__body">
        <div className="arc-product-card__dex">{formatProductMeta(product)}</div>
        <div className="arc-product-card__name">{product.name}</div>
        <div className="arc-product-card__meta">
          <span>{secondaryMeta}</span>
          <HpBar stock={product.stock} />
        </div>
        <div className="arc-product-card__price">
          {formatMoney(product.price)}
          <RefTag />
          <BsPrice usd={product.price} />
        </div>
        <div className="arc-product-card__actions">
          <button
            type="button"
            className="arc-btn arc-btn--block"
            onClick={handleAdd}
            disabled={soldOut}
            data-sound="add"
          >
            <PixelIcon name="pokeball" size={14} />
            {soldOut ? "Agotado" : "¡Yo te elijo!"}
          </button>
        </div>
      </div>
    </article>
  );
}
