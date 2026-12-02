const RATE_API_URL = "https://ve.dolarapi.com/v1/cotizaciones";
const CACHE_KEY = "px_rate_v1";
const CACHE_TTL_MS = 30 * 60 * 1000;

export function normalizeCotizaciones(data) {
  if (!Array.isArray(data)) return null;
  const eur =
    data.find((c) => c.moneda === "EUR" && (!c.fuente || c.fuente === "oficial")) ||
    data.find((c) => c.moneda === "EUR");
  if (!eur?.promedio) return null;
  return {
    rate: Number(eur.promedio),
    source: eur.fuente || "oficial",
    updatedAt: eur.fechaActualizacion || new Date().toISOString(),
  };
}

export async function fetchEuroRate() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 7000);
  try {
    const res = await fetch(RATE_API_URL, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`DolarAPI respondió ${res.status}`);
    const normalized = normalizeCotizaciones(await res.json());
    if (!normalized) throw new Error("No se encontró la tasa del euro");
    return normalized;
  } finally {
    clearTimeout(timeout);
  }
}

export function readRateCache() {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.rate || !parsed?.fetchedAt) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveRateCache(rate) {
  try {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ ...rate, fetchedAt: Date.now() })
    );
  } catch {
    // La tasa sigue en memoria si el navegador bloquea storage.
  }
}

export function clearRateCache() {
  try {
    localStorage.removeItem(CACHE_KEY);
  } catch {
    // noop
  }
}

export function cacheIsFresh(cache) {
  return Boolean(
    cache?.fetchedAt && Date.now() - Number(cache.fetchedAt) < CACHE_TTL_MS
  );
}

export function usdToBs(usd, rate) {
  const value = Number(usd) || 0;
  const r = Number(rate) || 0;
  if (r <= 0) return null;
  return value * r;
}

export function bsToUsd(bs, rate) {
  const value = Number(bs) || 0;
  const r = Number(rate) || 0;
  if (r <= 0) return null;
  return value / r;
}

export function bsCeilFromUsd(usd, rate) {
  const bs = usdToBs(usd, rate);
  if (bs === null) return null;
  return Math.ceil(bs * 100) / 100;
}

export function formatBs(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return "—";
  return `Bs ${n.toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatRate(value) {
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return "—";
  return n.toLocaleString("es-VE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}
