import { supabase } from "./supabase";

export const CATEGORY_KINDS = [
  { value: "plush", label: "Peluche" },
  { value: "bag", label: "Bolso" },
  { value: "other", label: "Otro" },
];

export const categoryKindLabel = (kind) =>
  CATEGORY_KINDS.find((item) => item.value === kind)?.label || "Producto";

export const slugify = (value) =>
  String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

export async function fetchCategories({ publicOnly = true } = {}) {
  let query = supabase
    .from("categories")
    .select("id, name, slug, kind, description, image_url, active, sort_order")
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (publicOnly) query = query.eq("active", true);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}
