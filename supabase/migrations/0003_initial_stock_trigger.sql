-- Pixel & Plush — registra el stock inicial de cada producto nuevo.
begin;

create or replace function public.log_initial_stock()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.stock > 0 then
    insert into public.stock_movements (plushie_id, delta, reason, note, stock_after, created_by)
    values (new.id, new.stock, 'initial', 'Stock inicial al crear producto', new.stock, auth.uid());
  end if;
  return new;
end;
$$;

revoke all on function public.log_initial_stock() from public;

drop trigger if exists plushies_initial_stock on public.plushies;
create trigger plushies_initial_stock
  after insert on public.plushies
  for each row execute function public.log_initial_stock();

commit;
