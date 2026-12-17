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

export const suggestSkuPrefix = (name = "", kind = "plush") => {
  const clean = String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  if (clean.length >= 3) return clean.slice(0, 3);
  if (kind === "bag") return "BOL";
  if (kind === "other") return "ACC";
  return "PEL";
};

export async function fetchCategories({ publicOnly = true } = {}) {
  const fields = publicOnly
    ? "id, name, slug, kind, description, image_url, active, sort_order, field_schema, seo_title, seo_description"
    : "id, name, slug, kind, description, image_url, active, sort_order, field_schema, seo_title, seo_description, sku_prefix, next_sku_seq";
  let query = supabase
    .from("categories")
    .select(fields)
    .order("sort_order", { ascending: true })
    .order("name", { ascending: true });

  if (publicOnly) query = query.eq("active", true);

  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}
