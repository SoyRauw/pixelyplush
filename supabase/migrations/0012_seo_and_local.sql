-- Pixel & Plush — Fase 12: SEO técnico, categorías y textos base
-- Idempotente. No borra productos, pedidos ni contenido personalizado existente.

begin;

-- =========================================================
-- Categorías: campos SEO y slug limpio
-- =========================================================
alter table public.categories
  add column if not exists seo_title text,
  add column if not exists seo_description text;

update public.categories
set slug = lower(slug)
where slug <> lower(slug);

update public.categories
set description = coalesce(
      nullif(trim(description), ''),
      'Peluches de colección para abrazar, regalar y exhibir. Personajes de la comunidad geek y otaku con stock real y envíos a toda Venezuela.'
    ),
    seo_title = coalesce(
      nullif(trim(seo_title), ''),
      'Peluches Pokémon y geek en Venezuela | Pixel & Plush'
    ),
    seo_description = coalesce(
      nullif(trim(seo_description), ''),
      'Compra peluches de colección en Venezuela: tamaños mini, medianos y grandes, stock real y delivery en Maracaibo. Atención directa por WhatsApp.'
    )
where slug = 'peluches';

update public.categories
set description = coalesce(
      nullif(trim(description), ''),
      'Bolsos bandoleros y accesorios inspirados en tus personajes favoritos. Prácticos para el día a día, con envíos a toda Venezuela.'
    ),
    seo_title = coalesce(
      nullif(trim(seo_title), ''),
      'Bolsos Pokémon y geek en Venezuela | Pixel & Plush'
    ),
    seo_description = coalesce(
      nullif(trim(seo_description), ''),
      'Bolsos bandoleros de colección con diseños geek y otaku. Stock real, fotos reales, envíos nacionales y delivery en Maracaibo.'
    )
where slug = 'bolsos';

update public.categories
set description = coalesce(
      nullif(trim(description), ''),
      'Humificadores y accesorios de colección para darle vida a tu espacio. Disponibles en Maracaibo con envíos a toda Venezuela.'
    ),
    seo_title = coalesce(
      nullif(trim(seo_title), ''),
      'Humificadores y accesorios geek en Venezuela | Pixel & Plush'
    ),
    seo_description = coalesce(
      nullif(trim(seo_description), ''),
      'Humificadores y accesorios de colección para tu escritorio o habitación. Stock real, envíos a toda Venezuela y delivery en Maracaibo.'
    )
where slug = 'humificadores';

-- =========================================================
-- Productos: títulos y descripciones SEO base
-- Solo completa campos vacíos o que repetían el nombre del producto.
-- =========================================================
update public.plushies p
set seo_title = case
  when c.kind = 'plush' then
    'Peluche ' || p.name ||
    coalesce(' ' || p.size_cm::text || ' cm', '') ||
    ' | Pixel & Plush'
  when c.kind = 'bag' then
    (case when p.name ilike 'bolso%' then p.name else 'Bolso ' || p.name end) ||
    ' | Pixel & Plush'
  else
    p.name || ' | Pixel & Plush'
end
from public.categories c
where p.category_id = c.id
  and (p.seo_title is null or trim(p.seo_title) = '');

update public.plushies p
set seo_description = case
  when c.kind = 'plush' then
    'Peluche ' || p.name ||
    coalesce(' de ' || p.size_cm::text || ' cm', '') ||
    ' con stock real. Envíos a toda Venezuela y delivery en Maracaibo. Pídelo por WhatsApp.'
  when c.kind = 'bag' then
    (case when p.name ilike 'bolso%' then p.name else 'Bolso ' || p.name end) ||
    ' de Pixel & Plush. Stock real, fotos reales y envíos a toda Venezuela. Pídelo por WhatsApp.'
  else
    p.name || ' en Pixel & Plush. Stock real y envíos a toda Venezuela. Pídelo por WhatsApp.'
end
from public.categories c
where p.category_id = c.id
  and (
    p.seo_description is null
    or trim(p.seo_description) = ''
    or p.seo_description = p.name
    or p.seo_description = p.name || ' | Pixel & Plush'
  );

-- =========================================================
-- Ajustes: SEO por defecto con enfoque Venezuela
-- Solo actualiza si sigue siendo el texto genérico anterior.
-- =========================================================
update public.site_settings
set seo = jsonb_build_object(
  'title', 'Peluches y bolsos geek en Venezuela | Pixel & Plush',
  'description', 'Peluches, bolsos y coleccionables geek en Maracaibo y con envíos a toda Venezuela. Stock real, fotos reales y atención por WhatsApp.'
)
where id = 1
  and seo->>'title' = 'Pixel & Plush | Peluches, bolsos y coleccionables';

commit;
