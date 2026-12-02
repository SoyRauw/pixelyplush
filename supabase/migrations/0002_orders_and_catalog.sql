-- Pixel & Plush — Fase 1: catálogo, pedidos, stock, clientes y ajustes
-- Migración idempotente. Aplica después de 0001_security_hotfix.sql.

begin;

-- =========================================================
-- Helpers
-- =========================================================
create or replace function public.slugify(value text)
returns text
language sql
immutable
as $$
  select trim(both '-' from lower(regexp_replace(coalesce(value, ''), '[^a-zA-Z0-9]+', '-', 'g')));
$$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- =========================================================
-- Categorías
-- =========================================================
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

insert into public.categories (name, slug, sort_order)
values ('Peluches Pokémon', 'peluches-pokemon', 1)
on conflict (slug) do nothing;

alter table public.categories enable row level security;
drop policy if exists categories_public_read on public.categories;
drop policy if exists categories_admin_all on public.categories;
create policy categories_public_read on public.categories
  for select to anon, authenticated using (true);
create policy categories_admin_all on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke insert, update, delete, truncate on public.categories from anon;
grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

-- =========================================================
-- Plushies: columnas nuevas + limpieza de datos
-- =========================================================
alter table public.plushies
  add column if not exists slug text,
  add column if not exists category_id uuid references public.categories(id) on delete set null,
  add column if not exists size_cm int check (size_cm is null or size_cm > 0),
  add column if not exists pokedex_number int check (pokedex_number is null or pokedex_number > 0),
  add column if not exists types text[],
  add column if not exists featured boolean not null default false,
  add column if not exists active boolean not null default true,
  add column if not exists low_stock_threshold int not null default 2,
  add column if not exists seo_title text,
  add column if not exists seo_description text,
  add column if not exists created_at timestamptz not null default now(),
  add column if not exists updated_at timestamptz not null default now();

update public.plushies
set size_cm = nullif((regexp_match(name, '(\d+)\s*cm', 'i'))[1], '')::int
where size_cm is null and name ~* '\d+\s*cm';

update public.plushies
set name = trim(regexp_replace(name, '\s*\d+\s*cm\s*', '', 'i'))
where name ~* '\d+\s*cm';

update public.plushies
set name = regexp_replace(trim(name), '\s+', ' ', 'g');

update public.plushies
set category_id = (select id from public.categories where slug = 'peluches-pokemon' limit 1)
where category_id is null;

update public.plushies
set slug = public.slugify(name) || case when size_cm is not null then '-' || size_cm || 'cm' else '' end
where slug is null;

-- Si hubiera dos slugs iguales, se desambigua con el id.
update public.plushies p
set slug = p.slug || '-' || substr(p.id::text, 1, 4)
where exists (
  select 1 from public.plushies q
  where q.slug = p.slug and q.id <> p.id
);

alter table public.plushies alter column slug set not null;
create unique index if not exists plushies_slug_key on public.plushies (slug);

-- Metadatos reales de colección (opcionales).
update public.plushies p
set pokedex_number = m.dex, types = m.types
from (
  values
    ('Bulbasaur', 1, array['Planta','Veneno']),
    ('Charmander', 4, array['Fuego']),
    ('Charizard', 6, array['Fuego','Volador']),
    ('Charizard Mega X', 6, array['Fuego','Dragón']),
    ('Squirtle', 7, array['Agua']),
    ('Pikachu', 25, array['Eléctrico']),
    ('Psyduck', 54, array['Agua']),
    ('Slowpoke', 79, array['Agua','Psíquico']),
    ('Gengar', 94, array['Fantasma','Veneno']),
    ('Cubone', 104, array['Tierra']),
    ('Snorlax', 143, array['Normal']),
    ('Dragonite', 149, array['Dragón','Volador']),
    ('Dragonite cute', 149, array['Dragón','Volador']),
    ('Mew', 151, array['Psíquico']),
    ('Chikorita', 152, array['Planta']),
    ('Umbreon', 197, array['Siniestro'])
) as m(name, dex, types)
where p.name = m.name;

update public.plushies
set featured = true
where (name, size_cm) in (
  ('Bulbasaur', 42),
  ('Charizard', 50),
  ('Chikorita', 44),
  ('Mew', 53),
  ('Squirtle', 56),
  ('Umbreon', 68)
);

drop trigger if exists plushies_updated_at on public.plushies;
create trigger plushies_updated_at
  before update on public.plushies
  for each row execute function public.set_updated_at();

-- La tienda pública solo ve productos activos; staff/admin ven todo.
drop policy if exists plushies_public_read on public.plushies;
drop policy if exists plushies_admin_all on public.plushies;
drop policy if exists plushies_staff_read on public.plushies;
create policy plushies_public_read on public.plushies
  for select to anon using (active = true);
create policy plushies_staff_read on public.plushies
  for select to authenticated using (public.is_staff());
create policy plushies_admin_all on public.plushies
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- =========================================================
-- Costos privados (no se exponen a la tienda)
-- =========================================================
create table if not exists public.product_costs (
  plushie_id uuid primary key references public.plushies(id) on delete cascade,
  cost numeric(10,2) check (cost is null or cost >= 0),
  updated_at timestamptz not null default now()
);

alter table public.product_costs enable row level security;
drop policy if exists product_costs_admin_all on public.product_costs;
create policy product_costs_admin_all on public.product_costs
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on table public.product_costs from anon;
grant select, insert, update, delete on table public.product_costs to authenticated;

-- =========================================================
-- Clientes
-- =========================================================
create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  email text,
  cedula text,
  notes text,
  accepts_marketing boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists customers_updated_at on public.customers;
create trigger customers_updated_at
  before update on public.customers
  for each row execute function public.set_updated_at();

alter table public.customers enable row level security;
drop policy if exists customers_staff_read on public.customers;
drop policy if exists customers_staff_update on public.customers;
drop policy if exists customers_admin_all on public.customers;
create policy customers_staff_read on public.customers
  for select to authenticated using (public.is_staff());
create policy customers_staff_update on public.customers
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy customers_admin_all on public.customers
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on table public.customers from anon;
revoke insert, delete, truncate on table public.customers from authenticated;
grant select, update on table public.customers to authenticated;

-- =========================================================
-- Pedidos
-- =========================================================
create sequence if not exists public.order_code_seq;

create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  client_request_id text unique,
  customer_id uuid references public.customers(id) on delete set null,
  customer_name text not null,
  customer_phone text not null,
  customer_email text,
  customer_cedula text,
  status text not null default 'pending'
    check (status in ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  payment_status text not null default 'pending'
    check (payment_status in ('pending', 'paid', 'refunded')),
  payment_method text,
  source text not null default 'web'
    check (source in ('web', 'pos', 'manual')),
  shipping_method text
    check (shipping_method is null or shipping_method in ('national', 'delivery_maracaibo', 'pickup', 'pos')),
  shipping_agency text,
  shipping_address text,
  city text,
  notes text,
  internal_notes text,
  subtotal numeric(10,2) not null default 0 check (subtotal >= 0),
  shipping_cost numeric(10,2) not null default 0 check (shipping_cost >= 0),
  discount numeric(10,2) not null default 0 check (discount >= 0),
  total numeric(10,2) not null default 0 check (total >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  confirmed_at timestamptz,
  paid_at timestamptz,
  shipped_at timestamptz,
  delivered_at timestamptz,
  cancelled_at timestamptz
);

create index if not exists orders_status_idx on public.orders (status, created_at desc);
create index if not exists orders_phone_idx on public.orders (customer_phone, created_at desc);

drop trigger if exists orders_updated_at on public.orders;
create trigger orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  plushie_id uuid references public.plushies(id) on delete set null,
  name text not null,
  slug text,
  image_url text,
  unit_price numeric(10,2) not null check (unit_price >= 0),
  quantity int not null check (quantity > 0),
  line_total numeric(10,2) not null check (line_total >= 0),
  created_at timestamptz not null default now()
);
create index if not exists order_items_order_idx on public.order_items (order_id);

create table if not exists public.stock_movements (
  id bigserial primary key,
  plushie_id uuid not null references public.plushies(id) on delete cascade,
  delta int not null,
  reason text not null check (reason in ('sale', 'restock', 'adjustment', 'return', 'cancellation', 'initial')),
  order_id uuid references public.orders(id) on delete set null,
  note text,
  stock_after int,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists stock_movements_plushie_idx on public.stock_movements (plushie_id, created_at desc);

create table if not exists public.order_events (
  id bigserial primary key,
  order_id uuid not null references public.orders(id) on delete cascade,
  status text,
  note text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists order_events_order_idx on public.order_events (order_id, created_at);

-- Movimiento inicial de stock (solo si no existe uno previo).
insert into public.stock_movements (plushie_id, delta, reason, note, stock_after)
select p.id, p.stock, 'initial', 'Stock inicial al migrar la tienda', p.stock
from public.plushies p
where p.stock > 0
  and not exists (
    select 1 from public.stock_movements sm
    where sm.plushie_id = p.id and sm.reason = 'initial'
  );

alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.order_events enable row level security;

drop policy if exists orders_staff_read on public.orders;
drop policy if exists orders_staff_update on public.orders;
drop policy if exists orders_admin_all on public.orders;
create policy orders_staff_read on public.orders
  for select to authenticated using (public.is_staff());
create policy orders_staff_update on public.orders
  for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy orders_admin_all on public.orders
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists order_items_staff_read on public.order_items;
drop policy if exists order_items_admin_all on public.order_items;
create policy order_items_staff_read on public.order_items
  for select to authenticated using (public.is_staff());
create policy order_items_admin_all on public.order_items
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists stock_movements_staff_read on public.stock_movements;
drop policy if exists stock_movements_admin_all on public.stock_movements;
create policy stock_movements_staff_read on public.stock_movements
  for select to authenticated using (public.is_staff());
create policy stock_movements_admin_all on public.stock_movements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists order_events_staff_read on public.order_events;
drop policy if exists order_events_admin_all on public.order_events;
create policy order_events_staff_read on public.order_events
  for select to authenticated using (public.is_staff());
create policy order_events_admin_all on public.order_events
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on table public.orders from anon;
revoke all on table public.order_items from anon;
revoke all on table public.stock_movements from anon;
revoke all on table public.order_events from anon;

revoke insert, delete, truncate on table public.orders from authenticated;
revoke insert, update, delete, truncate on table public.order_items from authenticated;
revoke insert, update, delete, truncate on table public.stock_movements from authenticated;
revoke insert, update, delete, truncate on table public.order_events from authenticated;

grant select, update on table public.orders to authenticated;
grant select on table public.order_items to authenticated;
grant select on table public.stock_movements to authenticated;
grant select on table public.order_events to authenticated;

-- =========================================================
-- Configuración pública de la tienda
-- =========================================================
create table if not exists public.site_settings (
  id int primary key default 1 check (id = 1),
  store_name text not null default 'Pixel & Plush',
  whatsapp text,
  email text,
  instagram text,
  address text,
  hours text,
  shipping jsonb not null default '{}'::jsonb,
  payments jsonb not null default '[]'::jsonb,
  seo jsonb not null default '{}'::jsonb,
  hero jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

insert into public.site_settings (id, store_name, whatsapp, email, instagram, address, hours, shipping, payments, seo, hero)
values (
  1,
  'Pixel & Plush',
  '584120445559',
  null,
  'pixelxplush',
  'URBE, Maracaibo, Venezuela',
  null,
  '{
    "national": {
      "label": "RUTA NACIONAL",
      "agencies": ["MRW", "Tealca", "Zoom", "Domesa"],
      "note": "El costo de envío lo cancela el destinatario al retirar. Te enviamos el número de guía."
    },
    "maracaibo": {
      "label": "RUTA MARACAIBO",
      "note": "Delivery a la puerta con costo adicional según tu zona. Coordinamos horario."
    }
  }'::jsonb,
  '["Pago Móvil", "Zelle", "Binance", "Efectivo", "Transferencia"]'::jsonb,
  '{
    "title": "Pixel & Plush | Peluches Pokémon de colección",
    "description": "Peluches Pokémon de colección, modelos 3D/AR y envíos a toda Venezuela."
  }'::jsonb,
  '{
    "badge": "NUEVA COLECCIÓN 2026",
    "title": "Abraza tu pasión.",
    "accent": "Colecciona leyendas.",
    "subtitle": "Peluches Pokémon de colección, 3D/AR y envíos a toda Venezuela."
  }'::jsonb
)
on conflict (id) do nothing;

drop trigger if exists site_settings_updated_at on public.site_settings;
create trigger site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

alter table public.site_settings enable row level security;
drop policy if exists site_settings_public_read on public.site_settings;
drop policy if exists site_settings_admin_update on public.site_settings;
create policy site_settings_public_read on public.site_settings
  for select to anon, authenticated using (true);
create policy site_settings_admin_update on public.site_settings
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
revoke insert, delete, truncate on public.site_settings from anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;

-- =========================================================
-- Newsletter
-- =========================================================
create table if not exists public.subscribers (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  source text not null default 'web',
  created_at timestamptz not null default now()
);

alter table public.subscribers enable row level security;
drop policy if exists subscribers_admin_read on public.subscribers;
create policy subscribers_admin_read on public.subscribers
  for select to authenticated using (public.is_admin());
revoke all on table public.subscribers from anon;
revoke insert, update, delete, truncate on table public.subscribers from authenticated;
grant select on table public.subscribers to authenticated;

-- =========================================================
-- RPC interna de creación de pedidos
-- =========================================================
create or replace function public._create_order(
  p_customer jsonb,
  p_items jsonb,
  p_shipping jsonb,
  p_payment_method text,
  p_notes text,
  p_client_request_id text,
  p_source text,
  p_discount numeric,
  p_status text,
  p_payment_status text,
  p_created_by uuid,
  p_enforce_rate_limit boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer jsonb := coalesce(p_customer, '{}'::jsonb);
  v_shipping jsonb := coalesce(p_shipping, '{}'::jsonb);
  v_customer_name text := trim(coalesce(v_customer->>'name', ''));
  v_phone text := trim(coalesce(v_customer->>'phone', ''));
  v_email text := nullif(trim(coalesce(v_customer->>'email', '')), '');
  v_cedula text := nullif(trim(coalesce(v_customer->>'cedula', '')), '');
  v_accepts boolean := coalesce((v_customer->>'accepts_marketing')::boolean, false);
  v_customer_id uuid;
  v_order_id uuid;
  v_code text;
  v_existing public.orders%rowtype;
  v_item jsonb;
  v_plushie public.plushies%rowtype;
  v_qty int;
  v_line numeric(10,2);
  v_subtotal numeric(10,2) := 0;
  v_shipping_cost numeric(10,2) := 0;
  v_discount numeric(10,2) := greatest(0, coalesce(p_discount, 0));
  v_total numeric(10,2);
  v_stock_after int;
  v_count int;
  v_delta int;
  v_shipping_method text := nullif(trim(coalesce(v_shipping->>'method', '')), '');
  v_agency text := nullif(trim(coalesce(v_shipping->>'agency', '')), '');
  v_address text := nullif(trim(coalesce(v_shipping->>'address', '')), '');
  v_city text := nullif(trim(coalesce(v_shipping->>'city', '')), '');
begin
  if v_customer_name = '' or v_phone = '' then
    raise exception 'Nombre y teléfono son obligatorios';
  end if;

  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'El pedido no tiene productos';
  end if;

  if jsonb_array_length(p_items) > 20 then
    raise exception 'Demasiados productos en un solo pedido';
  end if;

  if p_client_request_id is not null and p_client_request_id <> '' then
    select * into v_existing from public.orders where client_request_id = p_client_request_id;
    if found then
      return jsonb_build_object(
        'id', v_existing.id,
        'code', v_existing.code,
        'subtotal', v_existing.subtotal,
        'total', v_existing.total,
        'status', v_existing.status
      );
    end if;
  end if;

  if p_enforce_rate_limit then
    select count(*) into v_count
    from public.orders
    where customer_phone = v_phone
      and created_at > now() - interval '10 minutes';
    if v_count >= 5 then
      raise exception 'Demasiados pedidos en poco tiempo. Escríbenos por WhatsApp.';
    end if;
  end if;

  insert into public.customers (name, phone, email, cedula, accepts_marketing)
  values (v_customer_name, v_phone, v_email, v_cedula, v_accepts)
  on conflict (phone) do update
    set name = excluded.name,
        email = coalesce(excluded.email, customers.email),
        cedula = coalesce(excluded.cedula, customers.cedula),
        accepts_marketing = customers.accepts_marketing or excluded.accepts_marketing,
        updated_at = now()
  returning id into v_customer_id;

  v_code := 'PP-' || to_char(now(), 'YYYYMMDD') || '-' || upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6));

  insert into public.orders (
    code, client_request_id, customer_id, customer_name, customer_phone, customer_email,
    customer_cedula, status, payment_status, payment_method, source, shipping_method,
    shipping_agency, shipping_address, city, notes, subtotal, shipping_cost, discount,
    total, created_by
  ) values (
    v_code, nullif(p_client_request_id, ''), v_customer_id, v_customer_name, v_phone, v_email,
    v_cedula, p_status, p_payment_status, nullif(trim(coalesce(p_payment_method, '')), ''), p_source,
    case when p_source = 'pos' then null else v_shipping_method end,
    v_agency, v_address, v_city, nullif(trim(coalesce(p_notes, '')), ''),
    0, 0, 0, 0, p_created_by
  ) returning id into v_order_id;

  for v_item in select value from jsonb_array_elements(p_items)
  loop
    v_qty := coalesce((v_item->>'quantity')::int, 0);
    if v_qty < 1 or v_qty > 10 then
      raise exception 'Cantidad inválida';
    end if;

    select * into v_plushie
    from public.plushies
    where id = (v_item->>'plushie_id')::uuid
    for update;

    if not found then
      raise exception 'Producto no encontrado';
    end if;
    if not v_plushie.active then
      raise exception 'Producto no disponible: %', v_plushie.name;
    end if;
    if v_plushie.stock < v_qty then
      raise exception 'Sin stock suficiente para %', v_plushie.name;
    end if;

    v_line := v_plushie.price * v_qty;
    v_subtotal := v_subtotal + v_line;

    insert into public.order_items (
      order_id, plushie_id, name, slug, image_url, unit_price, quantity, line_total
    ) values (
      v_order_id, v_plushie.id, v_plushie.name, v_plushie.slug,
      coalesce(v_plushie.images->>0, v_plushie.image, ''), v_plushie.price, v_qty, v_line
    );

    update public.plushies
    set stock = stock - v_qty, updated_at = now()
    where id = v_plushie.id
    returning stock into v_stock_after;

    v_delta := -v_qty;
    insert into public.stock_movements (plushie_id, delta, reason, order_id, note, stock_after, created_by)
    values (v_plushie.id, v_delta, 'sale', v_order_id, 'Pedido ' || v_code, v_stock_after, p_created_by);
  end loop;

  if v_discount > v_subtotal then
    v_discount := v_subtotal;
  end if;
  v_total := greatest(0, v_subtotal + v_shipping_cost - v_discount);

  update public.orders
  set subtotal = v_subtotal,
      discount = v_discount,
      total = v_total,
      paid_at = case when p_payment_status = 'paid' then now() else paid_at end,
      delivered_at = case when p_status = 'delivered' then now() else delivered_at end
  where id = v_order_id;

  insert into public.order_events (order_id, status, note, created_by)
  values (
    v_order_id,
    p_status,
    case when p_source = 'pos' then 'Venta rápida registrada' else 'Pedido creado desde la tienda' end,
    p_created_by
  );

  return jsonb_build_object(
    'id', v_order_id,
    'code', v_code,
    'subtotal', v_subtotal,
    'discount', v_discount,
    'total', v_total,
    'status', p_status
  );
end;
$$;

revoke all on function public._create_order(jsonb, jsonb, jsonb, text, text, text, text, numeric, text, text, uuid, boolean) from public;

-- =========================================================
-- RPC públicas / de staff
-- =========================================================
create or replace function public.create_order(
  p_customer jsonb,
  p_items jsonb,
  p_shipping jsonb,
  p_payment_method text,
  p_notes text default null,
  p_client_request_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  return public._create_order(
    p_customer,
    p_items,
    p_shipping,
    p_payment_method,
    p_notes,
    p_client_request_id,
    'web',
    0,
    'pending',
    'pending',
    null,
    true
  );
end;
$$;

create or replace function public.create_pos_sale(
  p_customer jsonb,
  p_items jsonb,
  p_payment_method text,
  p_discount numeric default 0,
  p_client_request_id text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'No autorizado';
  end if;
  return public._create_order(
    p_customer,
    p_items,
    '{}'::jsonb,
    p_payment_method,
    null,
    p_client_request_id,
    'pos',
    coalesce(p_discount, 0),
    'delivered',
    'paid',
    auth.uid(),
    false
  );
end;
$$;

create or replace function public.get_order_status(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'code', o.code,
    'status', o.status,
    'payment_status', o.payment_status,
    'subtotal', o.subtotal,
    'shipping_cost', o.shipping_cost,
    'discount', o.discount,
    'total', o.total,
    'created_at', o.created_at,
    'items', coalesce(
      (
        select jsonb_agg(jsonb_build_object(
          'name', i.name,
          'slug', i.slug,
          'image_url', i.image_url,
          'quantity', i.quantity,
          'unit_price', i.unit_price,
          'line_total', i.line_total
        ))
        from public.order_items i
        where i.order_id = o.id
      ),
      '[]'::jsonb
    )
  )
  from public.orders o
  where o.code = p_code;
$$;

create or replace function public.cancel_order(p_order_id uuid, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_item public.order_items%rowtype;
  v_stock_after int;
begin
  if not public.is_staff() then
    raise exception 'No autorizado';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Pedido no encontrado';
  end if;
  if v_order.status = 'cancelled' then
    return;
  end if;
  if v_order.status in ('shipped', 'delivered') then
    raise exception 'No se puede cancelar un pedido enviado o entregado';
  end if;

  for v_item in select * from public.order_items where order_id = p_order_id
  loop
    if v_item.plushie_id is not null then
      update public.plushies
      set stock = stock + v_item.quantity, updated_at = now()
      where id = v_item.plushie_id
      returning stock into v_stock_after;

      insert into public.stock_movements (plushie_id, delta, reason, order_id, note, stock_after, created_by)
      values (v_item.plushie_id, v_item.quantity, 'cancellation', p_order_id, coalesce(p_note, 'Pedido cancelado'), v_stock_after, auth.uid());
    end if;
  end loop;

  update public.orders
  set status = 'cancelled', cancelled_at = now()
  where id = p_order_id;

  insert into public.order_events (order_id, status, note, created_by)
  values (p_order_id, 'cancelled', coalesce(p_note, 'Pedido cancelado'), auth.uid());
end;
$$;

create or replace function public.update_order_status(p_order_id uuid, p_status text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
begin
  if not public.is_staff() then
    raise exception 'No autorizado';
  end if;
  if p_status not in ('confirmed', 'shipped', 'delivered') then
    raise exception 'Estado inválido';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Pedido no encontrado';
  end if;
  if v_order.status = p_status then
    return;
  end if;
  if v_order.status = 'cancelled' then
    raise exception 'El pedido está cancelado';
  end if;
  if p_status = 'confirmed' and v_order.status <> 'pending' then
    raise exception 'Transición inválida';
  end if;
  if p_status = 'shipped' and v_order.status not in ('pending', 'confirmed') then
    raise exception 'Transición inválida';
  end if;
  if p_status = 'delivered' and v_order.status <> 'shipped' then
    raise exception 'Transición inválida';
  end if;

  update public.orders
  set status = p_status,
      confirmed_at = case when p_status = 'confirmed' then now() else confirmed_at end,
      shipped_at = case when p_status = 'shipped' then now() else shipped_at end,
      delivered_at = case when p_status = 'delivered' then now() else delivered_at end
  where id = p_order_id;

  insert into public.order_events (order_id, status, note, created_by)
  values (p_order_id, p_status, nullif(trim(coalesce(p_note, '')), ''), auth.uid());
end;
$$;

create or replace function public.mark_order_paid(p_order_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_staff() then
    raise exception 'No autorizado';
  end if;
  update public.orders
  set payment_status = 'paid', paid_at = now()
  where id = p_order_id;
  insert into public.order_events (order_id, status, note, created_by)
  values (p_order_id, null, 'Pago confirmado', auth.uid());
end;
$$;

create or replace function public.adjust_stock(
  p_plushie_id uuid,
  p_delta int,
  p_reason text,
  p_note text default null
)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_stock_after int;
begin
  if not public.is_staff() then
    raise exception 'No autorizado';
  end if;
  if p_delta = 0 then
    return (select stock from public.plushies where id = p_plushie_id);
  end if;
  if p_reason not in ('restock', 'adjustment', 'return') then
    raise exception 'Motivo inválido';
  end if;

  update public.plushies
  set stock = stock + p_delta, updated_at = now()
  where id = p_plushie_id and stock + p_delta >= 0
  returning stock into v_stock_after;

  if v_stock_after is null then
    raise exception 'El ajuste dejaría el stock negativo o el producto no existe';
  end if;

  insert into public.stock_movements (plushie_id, delta, reason, note, stock_after, created_by)
  values (p_plushie_id, p_delta, p_reason, nullif(trim(coalesce(p_note, '')), ''), v_stock_after, auth.uid());

  return v_stock_after;
end;
$$;

create or replace function public.subscribe(p_email text)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
begin
  if v_email = '' or v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Correo inválido';
  end if;
  insert into public.subscribers (email) values (v_email)
  on conflict (email) do nothing;
  return true;
end;
$$;

revoke all on function public.create_order(jsonb, jsonb, jsonb, text, text, text) from public;
revoke all on function public.create_pos_sale(jsonb, jsonb, text, numeric, text) from public;
revoke all on function public.get_order_status(text) from public;
revoke all on function public.cancel_order(uuid, text) from public;
revoke all on function public.update_order_status(uuid, text, text) from public;
revoke all on function public.mark_order_paid(uuid) from public;
revoke all on function public.adjust_stock(uuid, int, text, text) from public;
revoke all on function public.subscribe(text) from public;

grant execute on function public.create_order(jsonb, jsonb, jsonb, text, text, text) to anon, authenticated;
grant execute on function public.get_order_status(text) to anon, authenticated;
grant execute on function public.subscribe(text) to anon, authenticated;
grant execute on function public.create_pos_sale(jsonb, jsonb, text, numeric, text) to authenticated;
grant execute on function public.cancel_order(uuid, text) to authenticated;
grant execute on function public.update_order_status(uuid, text, text) to authenticated;
grant execute on function public.mark_order_paid(uuid) to authenticated;
grant execute on function public.adjust_stock(uuid, int, text, text) to authenticated;

commit;
