import { formatBs, formatRate } from "./rate.js";
import {
  formatFieldValue,
  getCategoryFields,
  getProductFieldValue,
  hasFieldValue,
} from "./categoryFields.js";

export const formatMoney = (value) => {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "$0.00";
  return `$${amount.toFixed(2)}`;
};

export const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString("es-VE", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const formatSize = (size) => (size ? `${size} CM` : "—");

export const formatPokedex = (number) =>
  number ? `N.º ${String(number).padStart(3, "0")}` : "ÍTEM";

export const formatTypes = (types) =>
  Array.isArray(types) && types.length > 0 ? types.join(" · ") : "COLECCIÓN";

export const formatWeight = (grams) => {
  const value = Number(grams);
  if (!value) return "";
  return value >= 1000 ? `${(value / 1000).toFixed(2)} kg` : `${value} g`;
};

export const formatProductMeta = (product) => {
  if (!product) return "";
  const schema = getCategoryFields(product.category);
  const parts = [];
  let hasIdentity = false;

  for (const field of schema) {
    if (!field.showInCard) continue;
    const value = getProductFieldValue(product, field);
    if (!hasFieldValue(value)) continue;

    if (field.key === "pokedex_number") {
      parts.push(formatPokedex(value));
      hasIdentity = true;
    } else if (field.key === "size_cm") {
      parts.push(formatSize(value));
      hasIdentity = true;
    } else if (field.key === "types") {
      parts.push(formatTypes(value));
    } else if (field.key === "weight_grams") {
      parts.push(formatWeight(value));
    } else if (["material", "color", "dimensions"].includes(field.key)) {
      parts.push(formatFieldValue(field, value));
    } else {
      const text = formatFieldValue(field, value);
      if (text) parts.push(`${field.label}: ${text}`);
    }
  }

  if (!hasIdentity) parts.unshift(product.category?.name || "Producto");

  return parts.filter(Boolean).join(" · ");
};

export const stockSegments = (stock) => {
  const safe = Math.max(0, Number(stock) || 0);
  return {
    total: 5,
    filled: Math.min(5, safe),
    low: safe === 1,
    out: safe <= 0,
    label: safe === 1 ? "¡ÚLTIMO!" : safe > 5 ? `x${safe}` : `x${safe}`,
  };
};

export const buildWhatsAppUrl = (phone, message) => {
  const clean = String(phone || "").replace(/\D/g, "");
  const text = encodeURIComponent(message || "");
  return `https://wa.me/${clean}?text=${text}`;
};

export const buildOrderMessage = (settings, order) => {
  const lines = [
    `¡Hola ${settings?.store_name || "Pixel & Plush"}! 👾`,
    `Quiero confirmar mi pedido *${order?.code || ""}*.`,
    "",
    ...(order?.items || []).map(
      (item) => `▪️ ${item.quantity}x ${item.name} — ${formatMoney(item.line_total)}`
    ),
    "",
    `Subtotal: ${formatMoney(order?.subtotal)}`,
    `Total: ${formatMoney(order?.total)}`,
    ...(order?.total_bs
      ? [
          `Total en Bs: ${formatBs(order.total_bs)}${
            order?.exchange_rate ? ` (tasa euro ${formatRate(order.exchange_rate)} Bs/$)` : ""
          }`,
        ]
      : []),
    "",
    "¿Me confirman disponibilidad y envío?",
  ];
  return lines.join("\n");
};
