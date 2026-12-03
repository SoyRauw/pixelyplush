# Supabase — Pixel & Plush

## Orden de migraciones

Aplica en orden:

1. `0001_security_hotfix.sql`
2. `0002_orders_and_catalog.sql`
3. `0003_initial_stock_trigger.sql`
4. `0004_new_users_inactive.sql`
5. `0005_categories_pricing_rate.sql`
6. `0006_auto_sku_by_category.sql`
7. `0007_barcode_payments_credit.sql`
8. `0008_finance_expenses.sql`
9. `0009_backfill_order_costs.sql`

Con Supabase CLI:

```bash
npx supabase db push --db-url "$SUPABASE_DB_URL"
```

## Reglas clave

- `categories`: lectura pública solo de activas; escritura `is_admin()`. Incluye prefijo y secuencia de SKU.
- `plushies`: lectura pública solo de activos; escritura `is_admin()`. El SKU y el barcode se autogeneran por categoría.
- `order_payments`: desglose de pagos POS; solo staff/admin.
- `customer_credit_movements`: saldo e historial de crédito; solo staff/admin.
- `expenses` y `expense_categories`: finanzas; solo staff/admin.
- `purchases`: legado, solo admin.
- `orders`, `order_items`, `customers`, `stock_movements`, `order_events`: solo staff/admin.
- `product_costs`: costos, margen y precio al mayor; solo staff/admin.
- `site_settings`: lectura pública; escritura admin. Incluye tasa manual de respaldo.
- `subscribers`: inserción vía RPC `subscribe`; lectura admin.
- `profiles`: lectura propia; administración admin.
- Storage `products` y `models3d`: lectura pública; escritura admin.

## RPCs

- `create_order(...)` — checkout web; valida stock/precio, guarda tasa y descuenta stock.
- `create_pos_sale(...)` — venta presencial; staff/admin; aplica precio mayor si el ítem lo pide y cumple el mínimo.
- `cancel_order(...)` — cancela y repone stock.
- `update_order_status(...)` — confirmed/shipped/delivered.
- `mark_order_paid(...)` — confirma pago.
- `adjust_stock(...)` — reposición/ajuste con historial.
- `get_order_status(code)` — estado público sin PII, con tasa y total en Bs.
- `subscribe(email)` — newsletter.

## Backup

Antes de cambios grandes, exporta `plushies`, `purchases`, `orders`, `order_items`,
`customers` y las policies. El backup de la migración inicial quedó fuera del repo.
