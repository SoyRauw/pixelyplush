export const SITE_URL = (
  import.meta.env.VITE_SITE_URL || "https://pixelyplush.web.app"
).replace(/\/+$/, "");

export const DEFAULT_OG_IMAGE = `${SITE_URL}/assets/pikachu.webp`;

export const STORE_LOCATION = {
  name: "Elite Store Mens",
  mall: "Centro Comercial Lago Mall",
  floor: "Piso 1",
  city: "Maracaibo",
  region: "Zulia",
  country: "VE",
  display: "Elite Store Mens, Centro Comercial Lago Mall, piso 1, Maracaibo, Venezuela",
};

export function absoluteUrl(path = "/") {
  if (!path) return SITE_URL;
  if (/^https?:\/\//i.test(path)) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${SITE_URL}${clean}`;
}

export function truncateMeta(text, max = 155) {
  const clean = String(text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "";
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${cut.slice(0, lastSpace > 80 ? lastSpace : cut.length).trim()}…`;
}

export function buildBreadcrumbJsonLd(items = []) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path || "/"),
    })),
  };
}

export function productSeoTitle(product) {
  if (!product) return "Producto | Pixel & Plush";
  const custom = String(product.seo_title || "").trim();
  if (custom) return custom;

  const name = product.name || "Producto";
  const size = product.size_cm ? ` ${product.size_cm} cm` : "";
  const kind = product.category?.kind;

  if (kind === "plush") return `Peluche ${name}${size} | Pixel & Plush`;
  if (kind === "bag") {
    return `${/^bolso/i.test(name) ? name : `Bolso ${name}`} | Pixel & Plush`;
  }
  if (product.category?.name) return `${name} - ${product.category.name} | Pixel & Plush`;
  return `${name}${size} | Pixel & Plush`;
}

export function productSeoDescription(product) {
  if (!product) {
    return "Peluches, bolsos y coleccionables en Pixel & Plush. Envíos a toda Venezuela.";
  }

  const custom = String(product.seo_description || "").trim();
  if (custom) return truncateMeta(custom, 160);

  const name = product.name || "Producto";
  const size = product.size_cm ? ` de ${product.size_cm} cm` : "";
  const kind = product.category?.kind;
  const description = String(product.description || "").trim();

  if (description.length >= 70) return truncateMeta(description, 160);

  if (kind === "plush") {
    return truncateMeta(
      `Peluche ${name}${size} con stock real. Envíos a toda Venezuela y delivery en Maracaibo. Pídelo por WhatsApp.`,
      160
    );
  }
  if (kind === "bag") {
    return truncateMeta(
      `${/^bolso/i.test(name) ? name : `Bolso ${name}`} de Pixel & Plush. Stock real y envíos a toda Venezuela. Pídelo por WhatsApp.`,
      160
    );
  }
  return truncateMeta(
    `${name} en Pixel & Plush. Stock real y envíos a toda Venezuela. Pídelo por WhatsApp.`,
    160
  );
}

export function categorySeoTitle(category) {
  if (!category) return "Categoría | Pixel & Plush";
  return (
    String(category.seo_title || "").trim() ||
    `${category.name} en Venezuela | Pixel & Plush`
  );
}

export function categorySeoDescription(category) {
  if (!category) return "";
  return truncateMeta(
    category.seo_description ||
      category.description ||
      `${category.name} en Pixel & Plush. Stock real y envíos a toda Venezuela.`,
    160
  );
}

export function buildStoreJsonLd(settings = {}) {
  const sameAs = [];
  if (settings.instagram) {
    sameAs.push(`https://www.instagram.com/${settings.instagram}/`);
  }

  return {
    "@type": "Store",
    "@id": `${SITE_URL}/#store`,
    name: settings.store_name || "Pixel & Plush",
    url: `${SITE_URL}/`,
    logo: `${SITE_URL}/favicon.svg`,
    image: DEFAULT_OG_IMAGE,
    description:
      settings.seo?.description ||
      "Peluches, bolsos y coleccionables geek en Maracaibo con envíos a toda Venezuela.",
    sameAs,
    telephone: settings.whatsapp
      ? `+${String(settings.whatsapp).replace(/\D/g, "")}`
      : undefined,
    priceRange: "$$",
    paymentAccepted:
      Array.isArray(settings.payments) && settings.payments.length
        ? settings.payments.join(", ")
        : undefined,
    address: {
      "@type": "PostalAddress",
      streetAddress: `${STORE_LOCATION.name}, ${STORE_LOCATION.mall}, ${STORE_LOCATION.floor}`,
      addressLocality: STORE_LOCATION.city,
      addressRegion: STORE_LOCATION.region,
      addressCountry: STORE_LOCATION.country,
    },
    areaServed: [
      { "@type": "City", name: "Maracaibo" },
      { "@type": "Country", name: "Venezuela" },
    ],
    containedInPlace: {
      "@type": "ShoppingCenter",
      name: `${STORE_LOCATION.mall} · ${STORE_LOCATION.name}`,
    },
    contactPoint: settings.whatsapp
      ? {
          "@type": "ContactPoint",
          telephone: `+${String(settings.whatsapp).replace(/\D/g, "")}`,
          contactType: "customer service",
          availableLanguage: ["es"],
          areaServed: "VE",
        }
      : undefined,
    parentOrganization: {
      "@id": `${SITE_URL}/#organization`,
    },
  };
}
