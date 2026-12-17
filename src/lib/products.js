import { supabase } from "./supabase";

export const PRODUCT_FIELDS = [
  "id",
  "slug",
  "sku",
  "name",
  "description",
  "price",
  "stock",
  "category_id",
  "size_cm",
  "pokedex_number",
  "types",
  "material",
  "color",
  "dimensions",
  "weight_grams",
  "attributes",
  "featured",
  "active",
  "low_stock_threshold",
  "images",
  "main_image_index",
  "model_3d_url",
  "created_at",
  "categories(name,slug,kind,active,field_schema)",
].join(",");

function normalizeProduct(product) {
  if (!product) return null;
  const { categories, ...rest } = product;
  return { ...rest, category: categories || null };
}

function isPublicProduct(product) {
  if (!product) return false;
  if (product.category_id && !product.category) return false;
  if (product.category?.active === false) return false;
  return true;
}

export async function fetchProducts({ includeOutOfStock = false } = {}) {
  let query = supabase
    .from("plushies")
    .select(PRODUCT_FIELDS)
    .eq("active", true)
    .order("featured", { ascending: false })
    .order("name", { ascending: true });

  if (!includeOutOfStock) query = query.gt("stock", 0);

  const { data, error } = await query;
  if (error) throw error;
  return (data || []).map(normalizeProduct).filter(isPublicProduct);
}

export async function fetchFeaturedProducts(limit = 8) {
  const { data, error } = await supabase
    .from("plushies")
    .select(PRODUCT_FIELDS)
    .eq("active", true)
    .eq("featured", true)
    .gt("stock", 0)
    .order("name", { ascending: true })
    .limit(limit);

  if (error) throw error;
  return (data || []).map(normalizeProduct).filter(isPublicProduct);
}

export async function fetchProductBySlug(slug) {
  const { data, error } = await supabase
    .from("plushies")
    .select(PRODUCT_FIELDS)
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  if (error) throw error;
  const product = normalizeProduct(data);
  return isPublicProduct(product) ? product : null;
}

export async function fetchRelatedProducts(product, limit = 4) {
  if (!product) return [];

  let query = supabase
    .from("plushies")
    .select(PRODUCT_FIELDS)
    .eq("active", true)
    .gt("stock", 0)
    .neq("id", product.id)
    .order("featured", { ascending: false })
    .order("name", { ascending: true })
    .limit(limit);

  if (product.category_id) {
    query = query.eq("category_id", product.category_id);
  } else if (product.size_cm) {
    query = query
      .gte("size_cm", Math.max(1, product.size_cm - 15))
      .lte("size_cm", product.size_cm + 15);
  }

  const { data, error } = await query;
  if (error) return [];
  return (data || []).map(normalizeProduct).filter(isPublicProduct);
}
