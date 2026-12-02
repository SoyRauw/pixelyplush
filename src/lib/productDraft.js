const KEY_PREFIX = "pp:product-draft:v1:";
const VERSION = 1;
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

const storageAvailable = () => typeof window !== "undefined" && Boolean(window.localStorage);

export function productDraftKey(userId, editingId) {
  return `${KEY_PREFIX}${userId || "anon"}:${editingId || "new"}`;
}

export function loadProductDraft(userId, editingId) {
  if (!userId || !storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(productDraftKey(userId, editingId));
    if (!raw) return null;
    const draft = JSON.parse(raw);
    if (!draft || draft.version !== VERSION) {
      window.localStorage.removeItem(productDraftKey(userId, editingId));
      return null;
    }
    const savedAt = draft.savedAt ? new Date(draft.savedAt).getTime() : 0;
    if (!savedAt || Date.now() - savedAt > MAX_AGE_MS) {
      window.localStorage.removeItem(productDraftKey(userId, editingId));
      return null;
    }
    if (!draft.form || typeof draft.form !== "object") return null;
    return draft;
  } catch {
    return null;
  }
}

export function saveProductDraft(userId, editingId, form) {
  if (!userId || !storageAvailable()) return;
  try {
    window.localStorage.setItem(
      productDraftKey(userId, editingId),
      JSON.stringify({
        version: VERSION,
        savedAt: new Date().toISOString(),
        editingId: editingId || null,
        form,
      })
    );
  } catch {
    // Si el navegador bloquea storage, el formulario sigue en memoria.
  }
}

export function clearProductDraft(userId, editingId) {
  if (!userId || !storageAvailable()) return;
  try {
    window.localStorage.removeItem(productDraftKey(userId, editingId));
  } catch {
    // noop
  }
}

export function productDraftHasContent(draft) {
  if (!draft?.form) return false;
  const form = draft.form;
  return Boolean(
    String(form.name || "").trim() ||
      String(form.description || "").trim() ||
      String(form.price || "").trim() ||
      String(form.wholesale_price || "").trim() ||
      (Array.isArray(form.images) && form.images.length > 0) ||
      String(form.model_3d_url || "").trim()
  );
}
