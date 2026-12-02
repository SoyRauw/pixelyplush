-- Pixel & Plush — Fase 6: SKU automático por categoría
-- Migra los SKU PP-#### existentes a PEL-#### y deja una secuencia atómica
-- por categoría para los productos nuevos.

begin;

-- =========================================================
-- Prefijo y secuencia por categoría
-- =========================================================
alter table public.categories
  add column if not exists sku_prefix text not null default 'GEN'
    check (sku_prefix ~ '^[A-Z0-9]{2,6}$'),
  add column if not exists next_sku_seq int not null default 1
    check (next_sku_seq > 0);

update public.categories
set sku_prefix = 'PEL'
where slug = 'peluches';

update public.categories
set sku_prefix = 'BOL'
where slug = 'bolsos';

update public.categories
set sku_prefix = 'ACC'
where slug not in ('peluches', 'bolsos')
  and (sku_prefix is null or sku_prefix = 'GEN');

-- Migrar los SKU temporales PP-#### a su prefijo de categoría.
with ranked as (
  select
    p.id,
    c.sku_prefix,
    row_number() over (
      partition by p.category_id
      order by p.created_at, p.id
    ) as rn
  from public.plushies p
  join public.categories c on c.id = p.category_id
  where p.sku ~ '^PP-[0-9]+$'
)
update public.plushies p
set sku = r.sku_prefix || '-' || lpad(r.rn::text, 4, '0')
from ranked r
where p.id = r.id;

-- Siguiente número real por categoría, contando sus SKU actuales.
update public.categories c
set next_sku_seq = coalesce(
  (
    select max((regexp_match(p.sku, '^' || c.sku_prefix || '-([0-9]+)$'))[1]::int) + 1
    from public.plushies p
    where p.category_id = c.id
  ),
  1
);

create unique index if not exists categories_sku_prefix_key
  on public.categories (sku_prefix);

-- =========================================================
-- Generación atómica del SKU
-- =========================================================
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

  return new;
end;
$$;

revoke all on function public.assign_product_sku() from public;

drop trigger if exists plushies_assign_sku on public.plushies;
create trigger plushies_assign_sku
  before insert or update of sku on public.plushies
  for each row execute function public.assign_product_sku();

-- Todos los productos tienen SKU. El trigger lo completa antes de esta restricción.
alter table public.plushies
  alter column sku set not null;

commit;
