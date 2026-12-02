-- Pixel & Plush — Fase 5: categorías, precios mayor/detal, tasa euro y pedidos
-- Migración idempotente. Compatible con el código desplegado: no cambia firmas de RPC.
-- La tasa viaja en el JSON de envío (web) o cliente (POS) y se valida en servidor.

begin;

-- =========================================================
-- Categorías
-- =========================================================
alter table public.categories
  add column if not exists kind text not null default 'plush'
    check (kind in ('plush', 'bag', 'other')),
  add column if not exists description text,
  add column if not exists image_url text,
  add column if not exists active boolean not null default true,
  add column if not exists updated_at timestamptz not null default now();

drop trigger if exists categories_updated_at on public.categories;
create trigger categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

-- La categoría existente pasa a ser "Peluches"; conserva sus productos por id.
update public.categories
set name = 'Peluches', slug = 'peluches', kind = 'plush'
where slug = 'peluches-pokemon';

insert into public.categories (name, slug, kind, sort_order, active)
values ('Bolsos', 'bolsos', 'bag', 2, true)
on conflict (slug) do update
set kind = excluded.kind,
    sort_order = excluded.sort_order;

-- Lectura pública solo de categorías activas; staff/admin ven todo.
drop policy if exists categories_public_read on public.categories;
drop policy if exists categories_staff_read on public.categories;
drop policy if exists categories_admin_all on public.categories;
create policy categories_public_read on public.categories
  for select to anon using (active = true);
create policy categories_staff_read on public.categories
  for select to authenticated using (public.is_staff());
create policy categories_admin_all on public.categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

grant select on public.categories to anon, authenticated;
grant insert, update, delete on public.categories to authenticated;

-- =========================================================
-- Productos: campos para bolsos y SKU
-- =========================================================
alter table public.plushies
  add column if not exists sku text,
  add column if not exists material text,
  add column if not exists color text,
  add column if not exists dimensions text,
  add column if not exists weight_grams int
    check (weight_grams is null or weight_grams >= 0);

-- SKU legible para los productos existentes. Editable luego desde el admin.
with numbered as (
  select id, row_number() over (order by created_at, id) as rn
  from public.plushies
  where sku is null
)
update public.plushies p
set sku = 'PP-' || lpad(n.rn::text, 4, '0')
from numbered n
where p.id = n.id;

create unique index if not exists plushies_sku_key
  on public.plushies (sku)
  where sku is not null;

-- =========================================================
-- Costos y precios privados
-- =========================================================
alter table public.product_costs
  add column if not exists shipping_cost numeric(10,2)
    check (shipping_cost is null or shipping_cost >= 0),
  add column if not exists freight_cost numeric(10,2)
    check (freight_cost is null or freight_cost >= 0),
  add column if not exists profit_margin numeric(10,2)
    check (profit_margin is null or profit_margin >= -100),
  add column if not exists wholesale_price numeric(10,2)
    check (wholesale_price is null or wholesale_price >= 0),
  add column if not exists min_wholesale_qty int not null default 0
    check (min_wholesale_qty >= 0);

drop policy if exists product_costs_staff_read on public.product_costs;
create policy product_costs_staff_read on public.product_costs
  for select to authenticated using (public.is_staff());

-- =========================================================
-- Pedidos: foto de la tasa euro
-- =========================================================
alter table public.orders
  add column if not exists exchange_rate numeric(14,4)
    check (exchange_rate is null or exchange_rate > 0),
  add column if not exists total_bs numeric(14,2)
    check (total_bs is null or total_bs >= 0);

-- =========================================================
-- Ajustes: tasa manual de respaldo
-- =========================================================
alter table public.site_settings
  add column if not exists exchange_rate numeric(14,4)
    check (exchange_rate is null or exchange_rate > 0),
  add column if not exists exchange_rate_manual boolean not null default false,
  add column if not exists exchange_rate_updated_at timestamptz;

-- Textos públicos más amplios y sin dirección física.
update public.site_settings
set address = null,
    seo = jsonb_build_object(
      'title', 'Pixel & Plush | Peluches, bolsos y coleccionables',
      'description', 'Peluches, bolsos y coleccionables para la comunidad geek y otaku. Envíos a toda Venezuela.'
    ),
    hero = jsonb_build_object(
      'badge', coalesce(hero->>'badge', 'NUEVA COLECCIÓN 2026'),
      'title', coalesce(hero->>'title', 'Abraza tu pasión.'),
      'accent', coalesce(hero->>'accent', 'Colecciona leyendas.'),
      'subtitle', 'Peluches, bolsos y coleccionables para la comunidad geek y otaku. Envíos a toda Venezuela.'
    )
where id = 1;

-- =========================================================
-- RPC interna de creación de pedidos
-- Misma firma. Agrega tasa y precio al mayor para POS.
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
  v_unit_price numeric(10,2);
  v_wholesale numeric(10,2);
  v_min_wholesale int;
  v_price_mode text;
  v_subtotal numeric(10,2) := 0;
  v_shipping_cost numeric(10,2) := 0;
  v_discount numeric(10,2) := greatest(0, coalesce(p_discount, 0));
  v_total numeric(10,2);
  v_exchange_rate numeric(14,4);
  v_total_bs numeric(14,2);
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

  -- Tasa euro de referencia. Se acepta desde envío (web) o cliente (POS).
  begin
    v_exchange_rate := nullif(trim(coalesce(
      v_shipping->>'exchange_rate',
      v_customer->>'exchange_rate',
      ''
    )), '')::numeric;
  exception when others then
    v_exchange_rate := null;
  end;
  if v_exchange_rate is not null and (v_exchange_rate <= 0 or v_exchange_rate > 1000000) then
    v_exchange_rate := null;
  end if;

  if p_client_request_id is not null and p_client_request_id <> '' then
    select * into v_existing from public.orders where client_request_id = p_client_request_id;
    if found then
      return jsonb_build_object(
        'id', v_existing.id,
        'code', v_existing.code,
        'subtotal', v_existing.subtotal,
        'total', v_existing.total,
        'status', v_existing.status,
        'exchange_rate', v_existing.exchange_rate,
        'total_bs', v_existing.total_bs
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
    total, exchange_rate, total_bs, created_by
  ) values (
    v_code, nullif(p_client_request_id, ''), v_customer_id, v_customer_name, v_phone, v_email,
    v_cedula, p_status, p_payment_status, nullif(trim(coalesce(p_payment_method, '')), ''), p_source,
    case when p_source = 'pos' then null else v_shipping_method end,
    v_agency, v_address, v_city, nullif(trim(coalesce(p_notes, '')), ''),
    0, 0, 0, 0, v_exchange_rate, null, p_created_by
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

    v_unit_price := coalesce(v_plushie.price, 0);
    v_price_mode := lower(nullif(trim(coalesce(v_item->>'price_mode', '')), ''));

    -- El precio al mayor solo aplica a ventas POS y si se alcanza el mínimo.
    if p_source = 'pos' and v_price_mode = 'wholesale' then
      select pc.wholesale_price, pc.min_wholesale_qty
      into v_wholesale, v_min_wholesale
      from public.product_costs pc
      where pc.plushie_id = v_plushie.id;

      if v_wholesale is not null
         and v_wholesale > 0
         and v_qty >= greatest(1, coalesce(v_min_wholesale, 1)) then
        v_unit_price := v_wholesale;
      end if;
    end if;

    v_line := v_unit_price * v_qty;
    v_subtotal := v_subtotal + v_line;

    insert into public.order_items (
      order_id, plushie_id, name, slug, image_url, unit_price, quantity, line_total
    ) values (
      v_order_id, v_plushie.id, v_plushie.name, v_plushie.slug,
      coalesce(v_plushie.images->>0, v_plushie.image, ''), v_unit_price, v_qty, v_line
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
  v_total_bs := case
    when v_exchange_rate is null then null
    else ceil(v_total * v_exchange_rate * 100) / 100
  end;

  update public.orders
  set subtotal = v_subtotal,
      discount = v_discount,
      total = v_total,
      exchange_rate = v_exchange_rate,
      total_bs = v_total_bs,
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
    'status', p_status,
    'exchange_rate', v_exchange_rate,
    'total_bs', v_total_bs
  );
end;
$$;

-- =========================================================
-- Estado público del pedido con tasa
-- =========================================================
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
    'payment_method', o.payment_method,
    'subtotal', o.subtotal,
    'shipping_cost', o.shipping_cost,
    'discount', o.discount,
    'total', o.total,
    'exchange_rate', o.exchange_rate,
    'total_bs', o.total_bs,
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

revoke all on function public._create_order(jsonb, jsonb, jsonb, text, text, text, text, numeric, text, text, uuid, boolean) from public;
revoke all on function public.get_order_status(text) from public;
grant execute on function public.get_order_status(text) to anon, authenticated;

commit;
