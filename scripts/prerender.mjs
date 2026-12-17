import fs from "node:fs";
import path from "node:path";
import { preview } from "vite";
import { chromium } from "playwright-core";

const ROOT = process.cwd();
const DIST = path.join(ROOT, "dist");
const SITE_URL = process.env.VITE_SITE_URL || "https://pixelyplush.web.app";
const PREVIEW_PORT = 4173;
const CONCURRENCY = 4;
const GUIDE_SLUGS = [
  "peluches-pokemon-venezuela",
  "peluches-coleccion-maracaibo",
  "bolsos-pokemon-uso-diario",
  "regalos-geek-venezuela",
];

function readEnv(file) {
  const values = {};
  if (!fs.existsSync(file)) return values;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match) values[match[1]] = match[2].replace(/^["']|["']$/g, "");
  }
  return values;
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function writeDist(relativePath, content) {
  const fullPath = path.join(DIST, relativePath);
  fs.mkdirSync(path.dirname(fullPath), { recursive: true });
  fs.writeFileSync(fullPath, content, "utf8");
}

async function fetchProducts() {
  const env = readEnv(path.join(ROOT, ".env"));
  const url = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.warn("  Sin credenciales de Supabase: se omite el prerender de productos.");
    return [];
  }
  const response = await fetch(
    `${url}/rest/v1/plushies?select=slug,name,updated_at,category_id,images,main_image_index&active=eq.true&order=name.asc`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } }
  );
  if (!response.ok) {
    console.warn("  No se pudieron leer productos:", response.status);
    return [];
  }
  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

async function fetchCategories() {
  const env = readEnv(path.join(ROOT, ".env"));
  const url = process.env.VITE_SUPABASE_URL || env.VITE_SUPABASE_URL;
  const key = process.env.VITE_SUPABASE_ANON_KEY || env.VITE_SUPABASE_ANON_KEY;
  if (!url || !key) {
    console.warn("  Sin credenciales de Supabase: se omite el prerender de categorías.");
    return [];
  }
  const response = await fetch(
    `${url}/rest/v1/categories?select=id,slug,name,description,seo_title,seo_description,active,updated_at&active=eq.true&order=sort_order.asc`,
    { headers: { apikey: key, Authorization: `Bearer ${key}` } }
  );
  if (!response.ok) {
    console.warn("  No se pudieron leer categorías:", response.status);
    return [];
  }
  const rows = await response.json();
  return Array.isArray(rows) ? rows : [];
}

function toLastmod(value, fallback) {
  if (!value) return fallback;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? fallback : date.toISOString().slice(0, 10);
}

function buildSitemap(products, categories) {
  const today = new Date().toISOString().slice(0, 10);
  const staticRoutes = [
    ["/", "1.0", "weekly"],
    ["/tienda", "0.9", "daily"],
    ["/guias", "0.7", "weekly"],
    ["/envios", "0.6", "monthly"],
    ["/nosotros", "0.5", "monthly"],
    ["/contacto", "0.5", "monthly"],
    ["/faq", "0.5", "monthly"],
    ["/privacidad", "0.3", "yearly"],
    ["/terminos", "0.3", "yearly"],
    ["/devoluciones", "0.3", "yearly"],
  ];
  const urls = [
    ...staticRoutes.map(([route, priority, changefreq]) => ({
      loc: `${SITE_URL}${route}`,
      lastmod: today,
      priority,
      changefreq,
    })),
    ...GUIDE_SLUGS.map((slug) => ({
      loc: `${SITE_URL}/guias/${slug}`,
      lastmod: today,
      priority: "0.7",
      changefreq: "monthly",
    })),
    ...categories.map((category) => ({
      loc: `${SITE_URL}/categoria/${category.slug}`,
      lastmod: toLastmod(category.updated_at, today),
      priority: "0.8",
      changefreq: "weekly",
    })),
    ...products.map((product) => {
      const images = Array.isArray(product.images) ? product.images : [];
      const index = Number(product.main_image_index) || 0;
      const rawImage = images[index] || images[0] || "";
      const image = rawImage
        ? rawImage.startsWith("http")
          ? rawImage
          : `${SITE_URL}${rawImage.startsWith("/") ? "" : "/"}${rawImage}`
        : "";
      return {
        loc: `${SITE_URL}/producto/${product.slug}`,
        lastmod: toLastmod(product.updated_at, today),
        priority: "0.8",
        changefreq: "weekly",
        image,
      };
    }),
  ];
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${urls.map((entry) => `  <url>
    <loc>${escapeXml(entry.loc)}</loc>
    <lastmod>${entry.lastmod}</lastmod>
    <changefreq>${entry.changefreq}</changefreq>
    <priority>${entry.priority}</priority>${entry.image ? `\n    <image:image>\n      <image:loc>${escapeXml(entry.image)}</image:loc>\n    </image:image>` : ""}
  </url>`).join("\n")}
</urlset>
`;
}

async function preparePage(page) {
  await page.route("**/*", (route) => {
    const request = route.request();
    const type = request.resourceType();
    if (["image", "font", "media"].includes(type)) return route.abort();
    const url = request.url();
    if (/google-analytics|googletagmanager|doubleclick/i.test(url)) return route.abort();
    return route.continue();
  });
}

async function waitForPage(page, route) {
  await page.goto(`http://127.0.0.1:${PREVIEW_PORT}${route.path}`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForFunction(
    () => document.querySelector("#root")?.children.length > 0,
    { timeout: 20000 }
  );
  await page.waitForSelector("h1", { timeout: 20000 });
  if (route.kind === "product") {
    await page.waitForFunction(
      (name) => document.title.includes(name),
      route.productName,
      { timeout: 15000 }
    ).catch(() => {});
  }
  if (route.kind === "category") {
    await page.waitForFunction(
      (name) => {
        const h1 = document.querySelector("h1");
        return h1 && h1.textContent.toLowerCase().includes(name.toLowerCase());
      },
      route.categoryName,
      { timeout: 15000 }
    ).catch(() => {});
  }
  await page.waitForTimeout(700);
  await page.evaluate(() => {
    document
      .querySelectorAll(
        'script[src*="googletagmanager"], script[src*="google-analytics"]'
      )
      .forEach((node) => node.remove());
  });
  await page.addStyleTag({
    content: '#root [style*="opacity: 0"], #root [style*="opacity:0"] { opacity: 1 !important; }',
  });
  await page.waitForTimeout(100);
}

async function main() {
  const shellPath = path.join(DIST, "index.html");
  const spaPath = path.join(DIST, "spa.html");
  if (!fs.existsSync(shellPath)) {
    throw new Error("No existe dist/index.html. Ejecuta primero npm run build.");
  }
  const shellHtml = fs.existsSync(spaPath)
    ? fs.readFileSync(spaPath, "utf8")
    : fs.readFileSync(shellPath, "utf8");

  console.log("Leyendo productos y categorías activas...");
  const [products, categories] = await Promise.all([fetchProducts(), fetchCategories()]);
  const categoriesWithProducts = categories.filter((category) =>
    products.some((product) => product.category_id === category.id)
  );
  console.log(
    `  ${products.length} productos, ${categories.length} categorías (${categoriesWithProducts.length} con productos)`
  );

  const routes = [
    { path: "/", file: "index.html", kind: "home" },
    { path: "/tienda", file: "tienda.html", kind: "catalog" },
    { path: "/guias", file: "guias.html", kind: "static" },
    ...GUIDE_SLUGS.map((slug) => ({
      path: `/guias/${slug}`,
      file: `guias/${slug}.html`,
      kind: "guide",
    })),
    { path: "/envios", file: "envios.html", kind: "static" },
    { path: "/nosotros", file: "nosotros.html", kind: "static" },
    { path: "/contacto", file: "contacto.html", kind: "static" },
    { path: "/faq", file: "faq.html", kind: "static" },
    { path: "/privacidad", file: "privacidad.html", kind: "static" },
    { path: "/terminos", file: "terminos.html", kind: "static" },
    { path: "/devoluciones", file: "devoluciones.html", kind: "static" },
    ...categoriesWithProducts.map((category) => ({
      path: `/categoria/${category.slug}`,
      file: `categoria/${category.slug}.html`,
      kind: "category",
      categoryName: category.name,
    })),
    ...products.map((product) => ({
      path: `/producto/${product.slug}`,
      file: `producto/${product.slug}.html`,
      kind: "product",
      productName: product.name,
    })),
  ];

  console.log("Levantando preview local...");
  const server = await preview({
    root: ROOT,
    logLevel: "warn",
    preview: { port: PREVIEW_PORT, strictPort: true, host: "127.0.0.1" },
  });

  let browser;
  try {
    const channel = process.env.PRERENDER_CHANNEL || "chrome";
    try {
      browser = await chromium.launch({ channel, headless: true });
    } catch {
      try {
        browser = await chromium.launch({ channel: "msedge", headless: true });
      } catch {
        browser = await chromium.launch({ headless: true });
      }
    }

    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      reducedMotion: "reduce",
    });

    const failures = [];
    const staticFailures = [];
    const results = [];
    let nextIndex = 0;
    let completed = 0;

    async function worker() {
      const page = await context.newPage();
      await preparePage(page);
      while (true) {
        const index = nextIndex++;
        if (index >= routes.length) break;
        const route = routes[index];
        try {
          await waitForPage(page, route);
          const html = await page.content();
          results.push({
            file: route.file,
            html: html.startsWith("<!DOCTYPE") ? html : `<!DOCTYPE html>\n${html}`,
          });
          completed += 1;
          if (completed % 10 === 0 || completed === routes.length) {
            console.log(`  ${completed}/${routes.length} páginas prerenderizadas`);
          }
        } catch (error) {
          failures.push({ route: route.path, error: error.message });
          if (route.kind !== "product") staticFailures.push(route.path);
          console.warn(`  Falló ${route.path}: ${error.message}`);
        }
      }
      await page.close();
    }

    console.log(`Prerenderizando ${routes.length} páginas...`);
    await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

    // Escribir al final evita que una página prerenderizada se use como shell
    // de las siguientes y duplique title/meta.
    results.forEach((result) => writeDist(result.file, result.html));

    writeDist("sitemap.xml", buildSitemap(products, categoriesWithProducts));
    writeDist(
      "robots.txt",
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\nDisallow: /pedido/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
    );
    writeDist(
      "spa.html",
      shellHtml.includes('name="robots"')
        ? shellHtml
        : shellHtml.replace(
            "</head>",
            '  <meta name="robots" content="noindex, nofollow" data-pp-seo="true" />\n  </head>'
          )
    );

    if (staticFailures.length > 0) {
      throw new Error(`Fallaron páginas principales: ${staticFailures.join(", ")}`);
    }

    console.log(`\nListo: ${completed - failures.length} páginas OK, ${failures.length} con error.`);
    console.log(`Sitemap: ${routes.length} URLs`);
    if (failures.length > 0) {
      console.log("Productos sin prerender (se servirán como SPA):");
      failures.slice(0, 10).forEach((failure) => console.log(`  - ${failure.route}: ${failure.error}`));
    }
  } finally {
    await browser?.close().catch(() => {});
    await server.close().catch(() => {});
  }
}

main().catch((error) => {
  console.error(`\nPrerender abortado: ${error.message}`);
  process.exitCode = 1;
});
