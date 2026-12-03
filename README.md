# Pixel & Plush

Tienda online de peluches, bolsos y coleccionables, con estética **Pixel Arcade** y panel administrativo propio.

- **Frontend:** React 19 + Vite 7 + React Router 7.
- **Datos:** Supabase (Postgres, Auth, Storage, RLS, RPC).
- **Hosting:** Firebase Hosting.
- **Diseño público:** skill `pixel-arcade-ui` (HUD arcade, marcos pixel, Press Start 2P / Pixelify Sans / VT323).
- **Admin:** shell lavanda con sidebar morado, dashboard, pedidos, productos, categorías, inventario, POS, clientes, reportes y ajustes.
- **Extras:** sonidos arcade sintetizados, tasa euro con respaldo manual, precios detal/mayor y modelos 3D optimizados.

## Rutas

### Tienda
- `/` — Home tipo pantalla de título.
- `/tienda` — Catálogo con búsqueda, filtros combinados y precios en Bs.
- `/producto/:slug` — Ficha de producto con galería y 3D/AR.
- `/checkout` — Checkout con pedido real y reserva de stock.
- `/pedido/:code` — Confirmación y estado.
- `/envios`, `/nosotros`, `/contacto`, `/faq`, `/privacidad`, `/terminos`, `/devoluciones`.
- `*` — 404.

### Admin
- `/admin` — Login.
- `/admin?tab=dashboard|orders|pos|products|categories|inventory|customers|reports|finance|settings`.

## Entorno

Crea `.env.local` (no se versiona) o usa las variables del proyecto:

```env
VITE_SUPABASE_URL=https://TU_PROYECTO.supabase.co
VITE_SUPABASE_ANON_KEY=TU_ANON_KEY
VITE_SITE_URL=https://pixelyplush.web.app
```

La `anon key` es pública por diseño. La seguridad real vive en RLS y RPCs, no en esconder la clave.

Para migraciones locales existe `.env.migration.local` con:

```env
SUPABASE_DB_URL=postgresql://postgres.TU_PROYECTO:TU_PASSWORD@REGION.pooler.supabase.com:5432/postgres
```

Ese archivo está ignorado por Git y no debe compartirse. Usa **Session pooler (5432)**, no Transaction pooler (6543), para DDL.

## Base de datos

Las migraciones están en `supabase/migrations/` y se aplican en orden:

1. `0001_security_hotfix.sql` — RLS, perfiles, roles, Storage, bloqueo de `purchases`.
2. `0002_orders_and_catalog.sql` — categorías, slugs, pedidos, stock, clientes, ajustes y RPCs.
3. `0003_initial_stock_trigger.sql` — movimiento inicial al crear producto.
4. `0004_new_users_inactive.sql` — los signups nuevos no tienen acceso al panel.
5. `0005_categories_pricing_rate.sql` — categorías con tipo, SKU, campos de bolso, precios mayor/detal, costos privados, tasa euro y snapshot en pedidos.
6. `0006_auto_sku_by_category.sql` — SKU automático por categoría (`PEL-0001`, `BOL-0001`) con secuencia atómica.
7. `0007_barcode_payments_credit.sql` — barcode, snapshots de costo/categoría, pagos mixtos y crédito de clientes.
8. `0008_finance_expenses.sql` — categorías de gasto y gastos operativos.
9. `0009_backfill_order_costs.sql` — recalcula costos históricos con los costos actuales.

Las 38 compras históricas de `purchases` se migraron a `orders` como pedidos
`manual / delivered / paid` para conservar el historial en el admin nuevo.
La tabla `purchases` queda como archivo solo-admin; no se muestra en la tienda
ni se usa para pedidos nuevos.

Aplicación recomendada (CLI de Supabase):

```bash
npx supabase db push --db-url "$SUPABASE_DB_URL"
```

Alternativa: pegar cada archivo en el **SQL Editor** de Supabase, en orden.

### Auth

- Desactivar **Allow new users to sign up** en Supabase → Authentication.
- El único usuario existente debe tener un perfil `admin` en `public.profiles`.
- Los usuarios nuevos del trigger quedan inactivos; actívalos manualmente solo si son staff.

### Storage

Buckets públicos de lectura:

- `products` — imágenes de producto y categorías.
- `models3d` — modelos `.glb` optimizados (Draco + texturas WebP 1024).

La escritura está restringida a `is_admin()`.

## Scripts

```bash
npm install
npm run dev        # desarrollo
npm run lint       # ESLint
npm run build      # build de producción
npm run prerender  # genera HTML estático, sitemap, robots y spa.html
npm run deploy     # firebase deploy --only hosting
```

`prerender` requiere Chrome/Edge instalado (usa `playwright-core`). En CI se puede usar Chrome del runner o instalar Chromium con Playwright.

## Deploy

`firebase.json` usa `cleanUrls` y rewrite a `/spa.html`. El flujo de GitHub Actions debe:

1. `npm ci`
2. `npm run lint`
3. `npm run build`
4. `npm run prerender`
5. deploy a Firebase Hosting.

Variables de entorno en GitHub Actions:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_SITE_URL`

El deploy a Firebase usa `FIREBASE_SERVICE_ACCOUNT_PIXELYPLUSH`.

## Precios y tasa

- `price` es el precio de detal; el precio al mayor vive en `product_costs` y solo lo usan admin/POS.
- El SKU se genera automáticamente por categoría (`PEL-0020`, `BOL-0001`) con una secuencia atómica; no se edita a mano.
- El código de barras se llena con el SKU y puede sobrescribirse para códigos de proveedor.
- La calculadora del producto usa costo + envío + flete + margen y guarda el resultado en `product_costs`.
- `order_items.unit_cost` congela el costo de cada venta; Finanzas lo usa para COGS y ganancia real.
- El POS acepta pagos mixtos y puede dejar el vuelto como crédito del cliente.
- Finanzas suma gastos por categoría y calcula ganancia neta, margen y valor del inventario.
- La tienda consulta la tasa EUR oficial de `ve.dolarapi.com` y la muestra como **Bs/$ (tasa euro)**.
- Si la API falla, usa la tasa manual de `site_settings.exchange_rate` o la última caché.
- Cada pedido guarda `exchange_rate` y `total_bs` para que el histórico no cambie.

## Seguridad

- RLS activo; `purchases`, `orders`, `customers`, `product_costs` y `subscribers` no son públicos.
- `create_order` valida stock y precios del lado servidor, con bloqueo de fila.
- `cancel_order` repone stock.
- `create_pos_sale` registra ventas presenciales como pagadas/entregadas.
- El precio al mayor vive en `product_costs`, nunca en la tabla pública; la RPC lo aplica solo a POS.
- La tasa euro se guarda como `exchange_rate` y `total_bs` en cada pedido.
- No se usa `service_role` en el cliente.
- Los datos de clientes solo son visibles para admin/staff autenticados.
- Revisa periódicamente policies y logs de Supabase.

## Diseño

La guía de diseño está en `pixel-arcade-ui.skill` (ZIP con `SKILL.md`, `arcade.css` y `hud-mapping.md`). El sistema público vive en `src/styles/arcade.css`; el admin en `src/styles/admin.css`.
