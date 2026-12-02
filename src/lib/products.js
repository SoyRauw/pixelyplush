import { supabase } from "./supabase";

export const PRODUCT_FIELDS = [
  "id",
  "slug",
  "name",
  "description",
  "price",
  "stock",
  "category_id",
  "size_cm",
  "pokedex_number",
  "types",
  "featured",
  "active",
  "low_stock_threshold",
  "images",
  "main_image_index",
  "model_3d_url",
  "created_at",
].join(",");

export async function fetchProducts() {
  const { data, error } = await supabase
    .from("plushies")
    .select(PRODUCT_FIELDS)
    .eq("active", true)
    .order("featured", { ascending: false })
    .order("name", { ascending: true });

  if (error) throw error;
  return data || [];
}

export async function fetchFeaturedProducts(limit = 8) {
  const { data, error } = await supabase
    .from("plushies")
    .select(PRODUCT_FIELDS)
    .eq("active", true)
    .eq("featured", true)
    .order("name", { ascending: true })
    .limit(limit);

  if (error) throw error;
  return data || [];
}

export async function fetchProductBySlug(slug) {
  const { data, error } = await supabase
    .from("plushies")
    .select(PRODUCT_FIELDS)
    .eq("slug", slug)
    .eq("active", true)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function fetchRelatedProducts(product, limit = 4) {
  if (!product) return [];
  let query = supabase
    .from("plushies")
    .select(PRODUCT_FIELDS)
    .eq("active", true)
    .neq("id", product.id)
    .order("featured", { ascending: false })
    .order("name", { ascending: true })
    .limit(limit);

  if (product.size_cm) {
    query = query.gte("size_cm", Math.max(1, product.size_cm - 15)).lte("size_cm", product.size_cm + 15);
  }

  const { data, error } = await query;
  if (error) return [];
  return data || [];
}
