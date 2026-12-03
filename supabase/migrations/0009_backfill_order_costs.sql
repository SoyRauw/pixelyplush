-- Pixel & Plush — Fase 9: recalcular costos históricos
-- Aplica el costo actual (costo + envío + flete) a las líneas de venta
-- que todavía no tienen unit_cost. Solo admin.

begin;

create or replace function public.backfill_order_item_costs()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count int := 0;
begin
  if not public.is_admin() then
    raise exception 'No autorizado';
  end if;

  update public.order_items oi
  set unit_cost = coalesce(pc.cost, 0)
    + coalesce(pc.shipping_cost, 0)
    + coalesce(pc.freight_cost, 0)
  from public.product_costs pc
  where pc.plushie_id = oi.plushie_id
    and oi.unit_cost is null
    and (pc.cost is not null or pc.shipping_cost is not null or pc.freight_cost is not null);

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.backfill_order_item_costs() from public;
grant execute on function public.backfill_order_item_costs() to authenticated;

commit;
