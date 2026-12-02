-- Pixel & Plush — Fase 0: hotfix de seguridad
-- Reemplaza las políticas "permitir todo" por RLS real con roles.
-- No elimina datos. El retiro de leaderboard se hace en una migración posterior,
-- después de exportar sus 17 registros.

begin;

-- =========================================================
-- 1. Perfiles y roles
-- =========================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'admin'
      and p.active
  );
$$;

create or replace function public.is_staff()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role in ('admin', 'staff')
      and p.active
  );
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.is_staff() from public;
grant execute on function public.is_admin() to anon, authenticated;
grant execute on function public.is_staff() to anon, authenticated;

drop policy if exists profiles_select_self on public.profiles;
drop policy if exists profiles_admin_all on public.profiles;
create policy profiles_select_self on public.profiles
  for select to authenticated
  using (auth.uid() = id);
create policy profiles_admin_all on public.profiles
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on table public.profiles from anon;
grant select, insert, update, delete on table public.profiles to authenticated;

-- Crear perfil automático para usuarios nuevos. Los nuevos entran como staff;
-- el dueño puede promoverlos después. Los signups deben quedar desactivados.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, role, active)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    'staff',
    true
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- El único usuario existente (el dueño) queda como admin.
insert into public.profiles (id, name, role, active)
select
  u.id,
  coalesce(u.raw_user_meta_data->>'name', split_part(u.email, '@', 1)),
  'admin',
  true
from auth.users u
on conflict (id) do nothing;

-- =========================================================
-- 2. Plushies: lectura pública, escritura solo admin
-- =========================================================
drop policy if exists "permitir todo" on public.plushies;
drop policy if exists "Allow authenticated users to manage plushies" on public.plushies;
drop policy if exists "Allow public read access on plushies" on public.plushies;
drop policy if exists plushies_public_read on public.plushies;
drop policy if exists plushies_admin_all on public.plushies;

create policy plushies_public_read on public.plushies
  for select to anon, authenticated
  using (true);
create policy plushies_admin_all on public.plushies
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke insert, update, delete, truncate, references, trigger on table public.plushies from anon;
grant select on table public.plushies to anon;

-- =========================================================
-- 3. Purchases: solo admin (38 registros históricos)
-- =========================================================
drop policy if exists "permitir todo" on public.purchases;
drop policy if exists purchases_admin_all on public.purchases;

create policy purchases_admin_all on public.purchases
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on table public.purchases from anon;
grant select, insert, update, delete on table public.purchases to authenticated;

-- =========================================================
-- 4. Leaderboard: bloquear mientras se exporta y retira
-- =========================================================
drop policy if exists "Allow anon delete" on public.leaderboard;
drop policy if exists "Allow anon insert" on public.leaderboard;
drop policy if exists "Allow public select" on public.leaderboard;
drop policy if exists leaderboard_admin_all on public.leaderboard;

create policy leaderboard_admin_all on public.leaderboard
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

revoke all on table public.leaderboard from anon;
grant select, insert, update, delete on table public.leaderboard to authenticated;

-- =========================================================
-- 5. Storage: escritura solo admin, lectura pública del bucket
-- =========================================================
drop policy if exists "Admin Delete Access" on storage.objects;
drop policy if exists "Admin Insert Access" on storage.objects;
drop policy if exists "Admin Update Access" on storage.objects;
drop policy if exists "Allow authenticated deletes on models3d" on storage.objects;
drop policy if exists "Allow authenticated updates on models3d" on storage.objects;
drop policy if exists "Allow authenticated uploads on models3d" on storage.objects;
drop policy if exists "Allow public read access on models3d" on storage.objects;
drop policy if exists "Public View Access" on storage.objects;
drop policy if exists "Give access to a file to user 1ifhysk_0" on storage.objects;
drop policy if exists "Give access to a file to user 1ifhysk_1" on storage.objects;
drop policy if exists "Give access to a file to user 1ifhysk_2" on storage.objects;
drop policy if exists "Give access to a file to user 1ifhysk_3" on storage.objects;
drop policy if exists storage_admin_select on storage.objects;
drop policy if exists storage_admin_insert on storage.objects;
drop policy if exists storage_admin_update on storage.objects;
drop policy if exists storage_admin_delete on storage.objects;

create policy storage_admin_select on storage.objects
  for select to authenticated
  using (public.is_admin() and bucket_id in ('products', 'models3d'));
create policy storage_admin_insert on storage.objects
  for insert to authenticated
  with check (public.is_admin() and bucket_id in ('products', 'models3d'));
create policy storage_admin_update on storage.objects
  for update to authenticated
  using (public.is_admin() and bucket_id in ('products', 'models3d'))
  with check (public.is_admin() and bucket_id in ('products', 'models3d'));
create policy storage_admin_delete on storage.objects
  for delete to authenticated
  using (public.is_admin() and bucket_id in ('products', 'models3d'));

commit;
