# Supabase — Pixel & Plush

## Orden de migraciones

Aplica en orden:

1. `0001_security_hotfix.sql`
2. `0002_orders_and_catalog.sql`
3. `0003_initial_stock_trigger.sql`
4. `0004_new_users_inactive.sql`

Con Supabase CLI:

```bash
npx supabase db push --db-url "$SUPABASE_DB_URL"
```

## Reglas clave

- `plushies`: lectura pública solo de activos; escritura `is_admin()`.
- `purchases`: legado, solo admin.
- `orders`, `order_items`, `customers`, `stock_movements`, `order_events`: solo staff/admin.
- `site_settings`: lectura pública; escritura admin.
- `subscribers`: inserción vía RPC `subscribe`; lectura admin.
- `profiles`: lectura propia; administración admin.
- Storage `products` y `models3d`: lectura pública; escritura admin.

## RPCs

- `create_order(...)` — checkout web; valida stock/precio y descuenta stock.
- `create_pos_sale(...)` — venta presencial; staff/admin.
- `cancel_order(...)` — cancela y repone stock.
- `update_order_status(...)` — confirmed/shipped/delivered.
- `mark_order_paid(...)` — confirma pago.
- `adjust_stock(...)` — reposición/ajuste con historial.
- `get_order_status(code)` — estado público sin PII.
- `subscribe(email)` — newsletter.

## Backup

Antes de cambios grandes, exporta `plushies`, `purchases`, `orders`, `order_items`,
`customers` y las policies. El backup de la migración inicial quedó fuera del repo.
