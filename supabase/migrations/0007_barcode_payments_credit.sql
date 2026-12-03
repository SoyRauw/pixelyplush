-- Pixel & Plush — Fase 7: barcode, costo congelado, pagos mixtos y crédito
-- Migración idempotente. Mantiene compatibilidad con el checkout web actual.

begin;

-- =========================================================
-- Código de barras
-- =========================================================
alter table public.plushies
  add column if not exists barcode text;

update public.plushies
set barcode = sku
where barcode is null or btrim(barcode) = '';

create unique index if not exists plushies_barcode_key
  on public.plushies (barcode)
  where barcode is not null;

alter table public.plushies
  alter column barcode set not null;

create or replace function public.assign_product_sku()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_prefix text;
  v_seq int;
begin
  if new.sku is null or btrim(new.sku) = '' then
    update public.categories
    set next_sku_seq = next_sku_seq + 1
    where id = new.category_id
    returning sku_prefix, next_sku_seq - 1 into v_prefix, v_seq;

    if not found then
      raise exception 'Selecciona una categoría válida para generar el SKU';
    end if;

    new.sku := v_prefix || '-' || lpad(v_seq::text, 4, '0');
  end if;

  if new.barcode is null or btrim(new.barcode) = '' then
    new.barcode := new.sku;
  end if;

  return new;
end;
$$;

revoke all on function public.assign_product_sku() from public;

drop trigger if exists plushies_assign_sku on public.plushies;
create trigger plushies_assign_sku
  before insert or update of sku, barcode on public.plushies
  for each row execute function public.assign_product_sku();

-- =========================================================
-- Snapshots históricos en order_items
-- =========================================================
alter table public.order_items
  add column if not exists unit_cost numeric(10,2)
    check (unit_cost is null or unit_cost >= 0),
  add column if not exists category_id uuid,
  add column if not exists category_name text;

update public.order_items oi
set unit_cost = case
  when pc.cost is null and pc.shipping_cost is null and pc.freight_cost is null then null
  else coalesce(pc.cost, 0) + coalesce(pc.shipping_cost, 0) + coalesce(pc.freight_cost, 0)
end
from public.product_costs pc
where pc.plushie_id = oi.plushie_id
  and oi.unit_cost is null;

update public.order_items oi
set category_id = p.category_id,
    category_name = c.name
from public.plushies p
left join public.categories c on c.id = p.category_id
where oi.plushie_id = p.id
  and (oi.category_id is null or oi.category_name is null);

-- =========================================================
-- Pagos mixtos
-- =========================================================
create table if not exists public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  method text not null check (method in ('cash_usd', 'cash_bs', 'pago_movil', 'zelle', 'binance', 'credit', 'other')),
  amount_usd numeric(12,4) not null check (amount_usd >= 0),
  amount_bs numeric(14,2) check (amount_bs is null or amount_bs >= 0),
  exchange_rate numeric(14,4) check (exchange_rate is null or exchange_rate > 0),
  reference text,
  created_at timestamptz not null default now()
);
create index if not exists order_payments_order_idx on public.order_payments (order_id);

alter table public.order_payments enable row level security;
drop policy if exists order_payments_staff_read on public.order_payments;
drop policy if exists order_payments_admin_all on public.order_payments;
create policy order_payments_staff_read on public.order_payments
  for select to authenticated using (public.is_staff());
create policy order_payments_admin_all on public.order_payments
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on table public.order_payments from anon;
grant select on table public.order_payments to authenticated;

alter table public.orders
  add column if not exists change_usd numeric(12,4) not null default 0
    check (change_usd >= 0),
  add column if not exists change_bs numeric(14,2)
    check (change_bs is null or change_bs >= 0),
  add column if not exists change_credit numeric(10,2) not null default 0
    check (change_credit >= 0);

-- =========================================================
-- Crédito de clientes
-- =========================================================
alter table public.customers
  add column if not exists credit_balance numeric(10,2) not null default 0
    check (credit_balance >= 0);

create table if not exists public.customer_credit_movements (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.customers(id) on delete cascade,
  amount numeric(10,2) not null check (amount <> 0),
  reason text,
  order_id uuid references public.orders(id) on delete set null,
  created_at timestamptz not null default now()
);
create index if not exists customer_credit_customer_idx
  on public.customer_credit_movements (customer_id, created_at desc);

alter table public.customer_credit_movements enable row level security;
drop policy if exists customer_credit_staff_read on public.customer_credit_movements;
drop policy if exists customer_credit_admin_all on public.customer_credit_movements;
create policy customer_credit_staff_read on public.customer_credit_movements
  for select to authenticated using (public.is_staff());
create policy customer_credit_admin_all on public.customer_credit_movements
  for all to authenticated using (public.is_admin()) with check (public.is_admin());
revoke all on table public.customer_credit_movements from anon;
grant select on table public.customer_credit_movements to authenticated;

create or replace function public.apply_customer_credit_movement()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    update public.customers
    set credit_balance = credit_balance + new.amount,
        updated_at = now()
    where id = new.customer_id;
  elsif tg_op = 'DELETE' then
    update public.customers
    set credit_balance = credit_balance - old.amount,
        updated_at = now()
    where id = old.customer_id;
  elsif tg_op = 'UPDATE' then
    update public.customers
    set credit_balance = credit_balance - old.amount + new.amount,
        updated_at = now()
    where id = old.customer_id;
  end if;
  return coalesce(new, old);
end;
$$;

revoke all on function public.apply_customer_credit_movement() from public;

drop trigger if exists customer_credit_balance_trigger on public.customer_credit_movements;
create trigger customer_credit_balance_trigger
  after insert or update or delete on public.customer_credit_movements
  for each row execute function public.apply_customer_credit_movement();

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
  v_payments jsonb := coalesce(v_customer->'payments', '[]'::jsonb);
  v_customer_name text := trim(coalesce(v_customer->>'name', ''));
  v_phone text := trim(coalesce(v_customer->>'phone', ''));
  v_email text := nullif(trim(coalesce(v_customer->>'email', '')), '');
  v_cedula text := nullif(trim(coalesce(v_customer->>'cedula', '')), '');
  v_accepts boolean := coalesce((v_customer->>'accepts_marketing')::boolean, false);
  v_change_mode text := lower(nullif(trim(coalesce(v_customer->>'change_mode', '')), ''));
  v_customer_id uuid;
  v_order_id uuid;
  v_code text;
  v_existing public.orders%rowtype;
  v_item jsonb;
  v_payment jsonb;
  v_plushie public.plushies%rowtype;
  v_qty int;
  v_line numeric(10,2);
  v_unit_price numeric(10,2);
  v_unit_cost numeric(10,2);
  v_wholesale numeric(10,2);
  v_min_wholesale int;
  v_price_mode text;
  v_category_id uuid;
  v_category_name text;
  v_subtotal numeric(10,2) := 0;
  v_shipping_cost numeric(10,2) := 0;
  v_discount numeric(10,2) := greatest(0, coalesce(p_discount, 0));
  v_total numeric(10,2);
  v_exchange_rate numeric(14,4);
  v_total_bs numeric(14,2);
  v_payment_count int := 0;
  v_pay_method text;
  v_first_payment_method text;
  v_pay_usd numeric(12,4);
  v_pay_bs numeric(14,2);
  v_pay_rate numeric(14,4);
  v_pay_ref text;
  v_paid_usd numeric(12,4) := 0;
  v_credit_used numeric(10,2) := 0;
  v_change_usd numeric(12,4) := 0;
  v_change_bs numeric(14,2);
  v_change_credit numeric(10,2) := 0;
  v_customer_credit numeric(10,2);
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
        'total_bs', v_existing.total_bs,
        'payments', coalesce((
          select jsonb_agg(jsonb_build_object(
            'method', op.method,
            'amount_usd', op.amount_usd,
            'amount_bs', op.amount_bs,
            'reference', op.reference
          ))
          from public.order_payments op where op.order_id = v_existing.id
        ), '[]'::jsonb),
        'change_usd', v_existing.change_usd,
        'change_bs', v_existing.change_bs,
        'change_credit', v_existing.change_credit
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
    v_category_id := v_plushie.category_id;
    v_category_name := null;
    if v_category_id is not null then
      select name into v_category_name from public.categories where id = v_category_id;
    end if;

    v_wholesale := null;
    v_min_wholesale := 0;
    v_unit_cost := null;

    select
      pc.wholesale_price,
      pc.min_wholesale_qty,
      case
        when pc.cost is null and pc.shipping_cost is null and pc.freight_cost is null then null
        else coalesce(pc.cost, 0) + coalesce(pc.shipping_cost, 0) + coalesce(pc.freight_cost, 0)
      end
    into v_wholesale, v_min_wholesale, v_unit_cost
    from public.product_costs pc
    where pc.plushie_id = v_plushie.id;

    if p_source = 'pos' and v_price_mode = 'wholesale' then
      if v_wholesale is not null
         and v_wholesale > 0
         and v_qty >= greatest(1, coalesce(v_min_wholesale, 1)) then
        v_unit_price := v_wholesale;
      end if;
    end if;

    v_line := v_unit_price * v_qty;
    v_subtotal := v_subtotal + v_line;

    insert into public.order_items (
      order_id, plushie_id, name, slug, image_url, unit_price, quantity, line_total,
      unit_cost, category_id, category_name
    ) values (
      v_order_id, v_plushie.id, v_plushie.name, v_plushie.slug,
      coalesce(v_plushie.images->>0, v_plushie.image, ''), v_unit_price, v_qty, v_line,
      v_unit_cost, v_category_id, v_category_name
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

  if jsonb_typeof(v_payments) = 'array' and jsonb_array_length(v_payments) > 0 then
    for v_payment in select value from jsonb_array_elements(v_payments)
    loop
      v_pay_method := lower(trim(coalesce(v_payment->>'method', '')));
      if v_pay_method not in ('cash_usd', 'cash_bs', 'pago_movil', 'zelle', 'binance', 'credit') then
        raise exception 'Método de pago inválido: %', v_pay_method;
      end if;

      v_pay_usd := null;
      v_pay_bs := null;
      v_pay_rate := coalesce(nullif(v_payment->>'exchange_rate', '')::numeric, v_exchange_rate);
      v_pay_ref := nullif(trim(coalesce(v_payment->>'reference', '')), '');

      if v_pay_method in ('cash_bs', 'pago_movil') then
        v_pay_bs := nullif(v_payment->>'amount_bs', '')::numeric;
        if v_pay_bs is null or v_pay_bs <= 0 then
          raise exception 'Monto en bolívares inválido';
        end if;
        if v_pay_rate is null or v_pay_rate <= 0 then
          raise exception 'Tasa inválida para pago en bolívares';
        end if;
        v_pay_usd := round(v_pay_bs / v_pay_rate, 4);
      else
        v_pay_usd := nullif(v_payment->>'amount_usd', '')::numeric;
        if v_pay_usd is null or v_pay_usd <= 0 then
          raise exception 'Monto en dólares inválido';
        end if;
      end if;

      v_paid_usd := v_paid_usd + v_pay_usd;
      if v_pay_method = 'credit' then
        v_credit_used := v_credit_used + v_pay_usd;
      end if;
      v_payment_count := v_payment_count + 1;
    end loop;

    if v_paid_usd + 0.01 < v_total then
      raise exception 'Pago insuficiente: faltan $%', round(v_total - v_paid_usd, 2);
    end if;

    v_change_usd := round(greatest(0, v_paid_usd - v_total), 4);

    if v_change_usd > 0.004 then
      if v_change_mode = 'credit' then
        v_change_credit := round(v_change_usd, 2);
      else
        if v_exchange_rate is null then
          raise exception 'Falta la tasa euro para entregar el vuelto en bolívares';
        end if;
        v_change_bs := round(v_change_usd * v_exchange_rate, 2);
      end if;
    end if;

    if v_credit_used > 0 then
      select credit_balance into v_customer_credit
      from public.customers
      where id = v_customer_id
      for update;
      if coalesce(v_customer_credit, 0) + 0.004 < v_credit_used then
        raise exception 'Saldo de crédito insuficiente. Disponible: $%', coalesce(v_customer_credit, 0);
      end if;
    end if;

    for v_payment in select value from jsonb_array_elements(v_payments)
    loop
      v_pay_method := lower(trim(coalesce(v_payment->>'method', '')));
      v_pay_usd := null;
      v_pay_bs := null;
      v_pay_rate := coalesce(nullif(v_payment->>'exchange_rate', '')::numeric, v_exchange_rate);
      v_pay_ref := nullif(trim(coalesce(v_payment->>'reference', '')), '');

      if v_pay_method in ('cash_bs', 'pago_movil') then
        v_pay_bs := nullif(v_payment->>'amount_bs', '')::numeric;
        v_pay_usd := round(v_pay_bs / v_pay_rate, 4);
      else
        v_pay_usd := nullif(v_payment->>'amount_usd', '')::numeric;
      end if;

      insert into public.order_payments (order_id, method, amount_usd, amount_bs, exchange_rate, reference)
      values (v_order_id, v_pay_method, v_pay_usd, v_pay_bs, v_pay_rate, v_pay_ref);

      if v_first_payment_method is null then
        v_first_payment_method := v_pay_method;
      end if;
    end loop;

    if v_credit_used > 0 then
      insert into public.customer_credit_movements (customer_id, amount, reason, order_id)
      values (v_customer_id, -round(v_credit_used, 2), 'Pago con crédito pedido ' || v_code, v_order_id);
    end if;

    if v_change_credit > 0 then
      insert into public.customer_credit_movements (customer_id, amount, reason, order_id)
      values (v_customer_id, v_change_credit, 'Vuelto a crédito pedido ' || v_code, v_order_id);
    end if;
  end if;

  update public.orders
  set subtotal = v_subtotal,
      discount = v_discount,
      total = v_total,
      exchange_rate = v_exchange_rate,
      total_bs = v_total_bs,
      payment_method = case
        when v_payment_count > 1 then 'multiple'
        when v_payment_count = 1 then v_first_payment_method
        else payment_method
      end,
      change_usd = v_change_usd,
      change_bs = v_change_bs,
      change_credit = v_change_credit,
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
    'total_bs', v_total_bs,
    'payments', coalesce((
      select jsonb_agg(jsonb_build_object(
        'method', op.method,
        'amount_usd', op.amount_usd,
        'amount_bs', op.amount_bs,
        'exchange_rate', op.exchange_rate,
        'reference', op.reference
      ))
      from public.order_payments op where op.order_id = v_order_id
    ), '[]'::jsonb),
    'change_usd', v_change_usd,
    'change_bs', v_change_bs,
    'change_credit', v_change_credit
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
    'payment_method', o.payment_method,
    'subtotal', o.subtotal,
    'shipping_cost', o.shipping_cost,
    'discount', o.discount,
    'total', o.total,
    'exchange_rate', o.exchange_rate,
    'total_bs', o.total_bs,
    'change_usd', o.change_usd,
    'change_bs', o.change_bs,
    'change_credit', o.change_credit,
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
    ),
    'payments', coalesce(
      (
        select jsonb_agg(jsonb_build_object(
          'method', p.method,
          'amount_usd', p.amount_usd,
          'amount_bs', p.amount_bs,
          'reference', p.reference
        ))
        from public.order_payments p
        where p.order_id = o.id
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
