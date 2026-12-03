-- Pixel & Plush — Fase 8: finanzas y gastos
-- Categorías de gasto + gastos operativos para calcular ganancia neta.

begin;

create table if not exists public.expense_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  color text,
  created_at timestamptz not null default now()
);

insert into public.expense_categories (name, color)
values
  ('Operación', '#7c4fd1'),
  ('Marketing', '#ff4fd8'),
  ('Envíos', '#2ff3ff'),
  ('Empaque', '#ffd23f'),
  ('Servicios', '#4ade80'),
  ('Otros', '#a894c4')
on conflict (name) do nothing;

create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  expense_date date not null default current_date,
  category_id uuid references public.expense_categories(id) on delete set null,
  description text,
  amount numeric(10,2) not null check (amount > 0),
  notes text,
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists expenses_date_idx on public.expenses (expense_date desc);
create index if not exists expenses_category_idx on public.expenses (category_id);

drop trigger if exists expenses_updated_at on public.expenses;
create trigger expenses_updated_at
  before update on public.expenses
  for each row execute function public.set_updated_at();

alter table public.expense_categories enable row level security;
alter table public.expenses enable row level security;

drop policy if exists expense_categories_staff_read on public.expense_categories;
drop policy if exists expense_categories_admin_all on public.expense_categories;
create policy expense_categories_staff_read on public.expense_categories
  for select to authenticated using (public.is_staff());
create policy expense_categories_admin_all on public.expense_categories
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists expenses_staff_read on public.expenses;
drop policy if exists expenses_admin_all on public.expenses;
create policy expenses_staff_read on public.expenses
  for select to authenticated using (public.is_staff());
create policy expenses_admin_all on public.expenses
  for all to authenticated using (public.is_admin()) with check (public.is_admin());

revoke all on table public.expense_categories from anon;
revoke all on table public.expenses from anon;
grant select on table public.expense_categories to authenticated;
grant select, insert, update, delete on table public.expense_categories to authenticated;
grant select, insert, update, delete on table public.expenses to authenticated;

commit;
