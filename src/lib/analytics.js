export const GA_MEASUREMENT_ID =
  import.meta.env.VITE_GA_MEASUREMENT_ID || "G-WW69PR1800";

let initialized = false;

export function isAdminPath(path = window.location.pathname) {
  return String(path || "").startsWith("/admin");
}

export function initAnalytics() {
  if (typeof window === "undefined" || initialized || !GA_MEASUREMENT_ID) return;
  if (isAdminPath()) return;
  initialized = true;

  window.dataLayer = window.dataLayer || [];
  window.gtag = function gtag() {
    window.dataLayer.push(arguments);
  };
  window.gtag("js", new Date());
  window.gtag("config", GA_MEASUREMENT_ID, { send_page_view: false });

  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(
    GA_MEASUREMENT_ID
  )}`;
  document.head.appendChild(script);
}

export function trackEvent(name, params = {}) {
  if (typeof window === "undefined" || !window.gtag || !GA_MEASUREMENT_ID) return;
  if (isAdminPath()) return;
  window.gtag("event", name, params);
}

export function trackPageView({
  pathname = window.location.pathname,
  search = window.location.search,
  title = document.title,
} = {}) {
  if (isAdminPath(pathname)) return;
  trackEvent("page_view", {
    page_path: `${pathname}${search}`,
    page_location: window.location.href,
    page_title: title,
  });
}

export function toGaItems(products = []) {
  return products.slice(0, 20).map((product) => ({
    item_id: product.id || product.slug || product.sku || product.name,
    item_name: product.name,
    item_category: product.category?.name || product.category_name || undefined,
    price: Number(product.price ?? product.unit_price ?? 0),
    quantity: Number(product.quantity ?? 1),
  }));
}
