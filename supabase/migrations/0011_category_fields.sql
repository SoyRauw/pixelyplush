-- Pixel & Plush — Fase 11: campos dinámicos por categoría
-- Cada categoría define qué datos se piden al crear un producto.
-- Idempotente: no borra productos, pedidos ni valores existentes.

begin;

-- =========================================================
-- Categorías: esquema de campos del producto
-- =========================================================
alter table public.categories
  add column if not exists field_schema jsonb;

-- Backfill solo de categorías que todavía no tienen esquema.
update public.categories
set field_schema = case
  when kind = 'plush' then
    '[
      {"key":"size_cm","label":"Tamaño","type":"number","unit":"cm","showInCard":true},
      {"key":"pokedex_number","label":"N.º Pokédex","type":"number","unit":"","showInCard":true},
      {"key":"types","label":"Tipos","type":"list","unit":"","showInCard":false}
    ]'::jsonb
  when kind = 'bag' then
    '[
      {"key":"material","label":"Material","type":"text","unit":"","showInCard":true},
      {"key":"color","label":"Color","type":"text","unit":"","showInCard":true},
      {"key":"dimensions","label":"Medidas","type":"text","unit":"","showInCard":false},
      {"key":"weight_grams","label":"Peso","type":"number","unit":"g","showInCard":false}
    ]'::jsonb
  else '[]'::jsonb
end
where field_schema is null;

alter table public.categories
  alter column field_schema set default '[]'::jsonb,
  alter column field_schema set not null;

alter table public.categories
  drop constraint if exists categories_field_schema_array;
alter table public.categories
  add constraint categories_field_schema_array
  check (jsonb_typeof(field_schema) = 'array');

-- =========================================================
-- Productos: valores de campos personalizados
-- =========================================================
alter table public.plushies
  add column if not exists attributes jsonb;

update public.plushies
set attributes = '{}'::jsonb
where attributes is null
   or jsonb_typeof(attributes) <> 'object';

alter table public.plushies
  alter column attributes set default '{}'::jsonb,
  alter column attributes set not null;

alter table public.plushies
  drop constraint if exists plushies_attributes_object;
alter table public.plushies
  add constraint plushies_attributes_object
  check (jsonb_typeof(attributes) = 'object');

commit;
