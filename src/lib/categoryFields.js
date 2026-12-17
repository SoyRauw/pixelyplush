export const PRODUCT_FIELD_LIBRARY = [
  {
    key: "size_cm",
    label: "Tamaño",
    type: "number",
    unit: "cm",
    defaultShowInCard: true,
    placeholder: "25",
  },
  {
    key: "pokedex_number",
    label: "N.º Pokédex",
    type: "number",
    unit: "",
    defaultShowInCard: true,
    placeholder: "25",
  },
  {
    key: "types",
    label: "Tipos",
    type: "list",
    unit: "",
    defaultShowInCard: false,
    placeholder: "Eléctrico, Planta...",
  },
  {
    key: "material",
    label: "Material",
    type: "text",
    unit: "",
    defaultShowInCard: true,
    placeholder: "Lona, poliéster...",
  },
  {
    key: "color",
    label: "Color",
    type: "text",
    unit: "",
    defaultShowInCard: true,
    placeholder: "Negro, lila...",
  },
  {
    key: "dimensions",
    label: "Medidas",
    type: "text",
    unit: "",
    defaultShowInCard: false,
    placeholder: "30 x 20 x 10 cm",
  },
  {
    key: "weight_grams",
    label: "Peso",
    type: "number",
    unit: "g",
    defaultShowInCard: false,
    placeholder: "500",
  },
];

export const CUSTOM_FIELD_TYPES = [
  { value: "text", label: "Texto" },
  { value: "number", label: "Número" },
  { value: "list", label: "Lista" },
];

const LIBRARY_BY_KEY = Object.fromEntries(
  PRODUCT_FIELD_LIBRARY.map((field) => [field.key, field])
);

const LIBRARY_ORDER = Object.fromEntries(
  PRODUCT_FIELD_LIBRARY.map((field, index) => [field.key, index])
);

const PRESET_KEYS = {
  plush: ["size_cm", "pokedex_number", "types"],
  bag: ["material", "color", "dimensions", "weight_grams"],
  other: [],
};

export const isLibraryField = (key) =>
  Object.prototype.hasOwnProperty.call(LIBRARY_BY_KEY, key);

export function fieldsForKind(kind = "other") {
  const keys = PRESET_KEYS[kind] || [];
  return keys
    .map((key) => LIBRARY_BY_KEY[key])
    .filter(Boolean)
    .map((def) => ({
      key: def.key,
      label: def.label,
      type: def.type,
      unit: def.unit,
      showInCard: def.defaultShowInCard,
    }));
}

function normalizeField(field) {
  const key = String(field?.key || "").trim();
  if (!key) return null;

  const def = LIBRARY_BY_KEY[key];
  if (def) {
    return {
      key,
      label: def.label,
      type: def.type,
      unit: def.unit,
      showInCard:
        typeof field?.showInCard === "boolean" ? field.showInCard : def.defaultShowInCard,
    };
  }

  return {
    key,
    label: String(field?.label || "").trim() || "Campo",
    type: ["text", "number", "list"].includes(field?.type) ? field.type : "text",
    unit: String(field?.unit || "").trim(),
    showInCard: Boolean(field?.showInCard),
  };
}

export function getCategoryFields(category) {
  if (Array.isArray(category?.field_schema)) {
    return category.field_schema.map(normalizeField).filter(Boolean);
  }
  return fieldsForKind(category?.kind);
}

export function categoryHasField(category, key) {
  return getCategoryFields(category).some((field) => field.key === key);
}

export function normalizeFieldSchemaForSave(fields = []) {
  const seen = new Set();
  const libraryFields = [];
  const customFields = [];

  for (const raw of Array.isArray(fields) ? fields : []) {
    const field = normalizeField(raw);
    if (!field || seen.has(field.key)) continue;
    seen.add(field.key);
    if (isLibraryField(field.key)) libraryFields.push(field);
    else customFields.push(field);
  }

  libraryFields.sort(
    (a, b) => (LIBRARY_ORDER[a.key] ?? 99) - (LIBRARY_ORDER[b.key] ?? 99)
  );

  return [...libraryFields, ...customFields];
}

export function validateFieldSchema(fields = []) {
  const list = Array.isArray(fields) ? fields : [];
  const custom = list.filter((field) => field?.key && !isLibraryField(field.key));

  if (custom.some((field) => !String(field.label || "").trim())) {
    return "Completa el nombre de los campos personalizados o quítalos.";
  }

  const labels = list
    .map((field) => String(field?.label || field?.key || "").trim().toLowerCase())
    .filter(Boolean);

  if (new Set(labels).size !== labels.length) {
    return "Hay nombres de campos repetidos. Usa nombres distintos.";
  }

  return "";
}

function keySlug(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

export function makeCustomFieldKey(label = "campo", existingKeys = []) {
  const base = `custom_${keySlug(label) || "campo"}`;
  const used = new Set(existingKeys);
  let candidate = base;
  let index = 2;
  while (used.has(candidate)) {
    candidate = `${base}_${index}`;
    index += 1;
  }
  return candidate;
}

export function getProductFieldValue(product, fieldOrKey) {
  const key = typeof fieldOrKey === "string" ? fieldOrKey : fieldOrKey?.key;
  if (!product || !key) return null;
  if (isLibraryField(key)) return product[key] ?? null;
  return product.attributes?.[key] ?? null;
}

export function hasFieldValue(value) {
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === "number") return Number.isFinite(value);
  return value !== null && value !== undefined && String(value).trim() !== "";
}

export function formatFieldValue(fieldOrKey, value) {
  if (!hasFieldValue(value)) return "";
  const key = typeof fieldOrKey === "string" ? fieldOrKey : fieldOrKey?.key;
  const field =
    typeof fieldOrKey === "string"
      ? LIBRARY_BY_KEY[key] || { key, label: key, type: "text", unit: "" }
      : fieldOrKey;

  if (Array.isArray(value)) return value.join(" · ");

  if (key === "weight_grams") {
    const grams = Number(value);
    if (!Number.isFinite(grams)) return "";
    return grams >= 1000 ? `${(grams / 1000).toFixed(2)} kg` : `${grams} g`;
  }

  if (field.type === "number") {
    const amount = Number(value);
    if (!Number.isFinite(amount)) return "";
    return field.unit ? `${amount} ${field.unit}` : `${amount}`;
  }

  return String(value).trim();
}

export function productAttributesSearchText(product) {
  const values = Object.values(product?.attributes || {});
  return values
    .flatMap((value) => (Array.isArray(value) ? value : [value]))
    .filter((value) => value !== null && value !== undefined && String(value).trim() !== "")
    .join(" ");
}
