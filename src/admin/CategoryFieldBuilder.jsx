import { Plus, Sparkles, Trash2 } from "lucide-react";
import {
  CUSTOM_FIELD_TYPES,
  PRODUCT_FIELD_LIBRARY,
  fieldsForKind,
  isLibraryField,
  makeCustomFieldKey,
} from "../lib/categoryFields";
import { categoryKindLabel } from "../lib/categories";

const CUSTOM_FIELD_DEFAULT = {
  label: "",
  type: "text",
  unit: "",
  showInCard: false,
};

export default function CategoryFieldBuilder({ value = [], kind = "other", onChange }) {
  const fields = Array.isArray(value) ? value : [];
  const librarySelected = fields.filter((field) => isLibraryField(field.key));
  const customFields = fields.filter((field) => !isLibraryField(field.key));

  const updateFields = (next) => onChange?.(next);

  const toggleLibrary = (def) => {
    const exists = fields.some((field) => field.key === def.key);
    if (exists) {
      updateFields(fields.filter((field) => field.key !== def.key));
      return;
    }
    updateFields([
      ...fields,
      {
        key: def.key,
        label: def.label,
        type: def.type,
        unit: def.unit,
        showInCard: def.defaultShowInCard,
      },
    ]);
  };

  const updateField = (key, patch) => {
    updateFields(
      fields.map((field) => (field.key === key ? { ...field, ...patch } : field))
    );
  };

  const addCustom = () => {
    const key = makeCustomFieldKey("campo", fields.map((field) => field.key));
    updateFields([...fields, { key, ...CUSTOM_FIELD_DEFAULT }]);
  };

  const removeCustom = (key) => {
    updateFields(fields.filter((field) => field.key !== key));
  };

  const applyPreset = () => {
    const custom = fields.filter((field) => !isLibraryField(field.key));
    updateFields([...fieldsForKind(kind), ...custom]);
  };

  const recommendedLabel =
    kind === "other"
      ? "Quitar campos"
      : `Usar recomendados de ${categoryKindLabel(kind).toLowerCase()}`;

  return (
    <div className="adm-field-builder">
      <div className="adm-field-builder__head">
        <div>
          <div className="adm-card__title">Datos que pide esta categoría</div>
          <p className="adm-table__meta">
            Marca los campos que quieres pedir al crear un producto.
          </p>
        </div>
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={applyPreset}>
          <Sparkles size={12} /> {recommendedLabel}
        </button>
      </div>

      <div className="adm-field-chips" role="group" aria-label="Campos disponibles">
        {PRODUCT_FIELD_LIBRARY.map((def) => {
          const active = fields.some((field) => field.key === def.key);
          return (
            <button
              key={def.key}
              type="button"
              className={`adm-field-chip${active ? " is-active" : ""}`}
              onClick={() => toggleLibrary(def)}
              aria-pressed={active}
            >
              {active ? "✓ " : "+ "}
              {def.label}
            </button>
          );
        })}
      </div>

      {librarySelected.length > 0 && (
        <div className="adm-field-builder__options">
          {librarySelected.map((field) => {
            const def = PRODUCT_FIELD_LIBRARY.find((item) => item.key === field.key);
            return (
              <label className="adm-checkbox" key={field.key}>
                <input
                  type="checkbox"
                  checked={field.showInCard !== false}
                  onChange={(event) =>
                    updateField(field.key, { showInCard: event.target.checked })
                  }
                />
                <span>Mostrar {def?.label || field.label} en la tarjeta</span>
              </label>
            );
          })}
        </div>
      )}

      <div className="adm-field-builder__custom-head">
        <div>
          <div className="adm-card__title">Campos personalizados</div>
          <p className="adm-table__meta">
            Ejemplos: Personaje, Escala, Edición, Talla. Se guardan solo en esta categoría.
          </p>
        </div>
        <button type="button" className="adm-btn adm-btn--ghost adm-btn--sm" onClick={addCustom}>
          <Plus size={12} /> Agregar campo
        </button>
      </div>

      {customFields.length === 0 ? (
        <p className="adm-table__meta">Sin campos personalizados.</p>
      ) : (
        <div className="adm-custom-fields">
          {customFields.map((field) => (
            <div className="adm-custom-field" key={field.key}>
              <div className="adm-form__row">
                <div className="adm-field">
                  <label className="adm-label">Nombre del campo</label>
                  <input
                    className="adm-input"
                    value={field.label || ""}
                    onChange={(event) => updateField(field.key, { label: event.target.value })}
                    placeholder="Personaje"
                  />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Tipo</label>
                  <select
                    className="adm-select"
                    value={field.type || "text"}
                    onChange={(event) => updateField(field.key, { type: event.target.value })}
                  >
                    {CUSTOM_FIELD_TYPES.map((type) => (
                      <option key={type.value} value={type.value}>
                        {type.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="adm-custom-field__foot">
                <div className="adm-field">
                  <label className="adm-label">Unidad (opcional)</label>
                  <input
                    className="adm-input"
                    value={field.unit || ""}
                    onChange={(event) => updateField(field.key, { unit: event.target.value })}
                    placeholder="cm, g, ml..."
                  />
                </div>
                <label className="adm-checkbox">
                  <input
                    type="checkbox"
                    checked={Boolean(field.showInCard)}
                    onChange={(event) =>
                      updateField(field.key, { showInCard: event.target.checked })
                    }
                  />
                  Mostrar en la tarjeta
                </label>
                <button
                  type="button"
                  className="adm-btn adm-btn--ghost adm-btn--sm"
                  onClick={() => removeCustom(field.key)}
                >
                  <Trash2 size={12} /> Quitar
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
