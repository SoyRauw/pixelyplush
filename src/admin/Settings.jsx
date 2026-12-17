import { useEffect, useState } from "react";
import { RefreshCw, Save } from "lucide-react";
import { supabase } from "../lib/supabase";
import { useSettings } from "../context/SettingsContext";
import { useRate } from "../context/RateContext";
import { formatRate } from "../lib/rate";

export default function Settings() {
  const { settings, refresh } = useSettings();
  const {
    rate: liveRate,
    source: rateSource,
    updatedAt: rateUpdatedAt,
    loading: rateLoading,
    error: rateError,
    refresh: refreshRate,
  } = useRate();
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    setForm({
      store_name: settings.store_name || "Pixel & Plush",
      whatsapp: settings.whatsapp || "",
      email: settings.email || "",
      instagram: settings.instagram || "",
      hours: settings.hours || "",
      exchange_rate: settings.exchange_rate ?? "",
      exchange_rate_manual: Boolean(settings.exchange_rate_manual),
      payments: (settings.payments || []).join(", "),
      national_agencies: (settings.shipping?.national?.agencies || []).join(", "),
      national_note: settings.shipping?.national?.note || "",
      maracaibo_note: settings.shipping?.maracaibo?.note || "",
      seo_title: settings.seo?.title || "",
      seo_description: settings.seo?.description || "",
      hero_badge: settings.hero?.badge || "",
      hero_title: settings.hero?.title || "",
      hero_accent: settings.hero?.accent || "",
      hero_subtitle: settings.hero?.subtitle || "",
    });
  }, [settings]);

  if (!form) return <div className="adm-skeleton" />;

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));
  const updateCheck = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.checked }));

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage("");
    setError("");
    const manualRate = Number(form.exchange_rate) || null;
    const payload = {
      store_name: form.store_name.trim(),
      whatsapp: form.whatsapp.trim(),
      email: form.email.trim() || null,
      instagram: form.instagram.trim() || null,
      hours: form.hours.trim() || null,
      exchange_rate: manualRate,
      exchange_rate_manual: Boolean(form.exchange_rate_manual && manualRate),
      exchange_rate_updated_at: manualRate ? new Date().toISOString() : null,
      payments: form.payments.split(",").map((item) => item.trim()).filter(Boolean),
      shipping: {
        national: {
          label: "RUTA NACIONAL",
          agencies: form.national_agencies.split(",").map((item) => item.trim()).filter(Boolean),
          note: form.national_note.trim(),
        },
        maracaibo: {
          label: "RUTA MARACAIBO",
          note: form.maracaibo_note.trim(),
        },
      },
      seo: {
        title: form.seo_title.trim(),
        description: form.seo_description.trim(),
      },
      hero: {
        badge: form.hero_badge.trim(),
        title: form.hero_title.trim(),
        accent: form.hero_accent.trim(),
        subtitle: form.hero_subtitle.trim(),
      },
    };
    const { error: updateError } = await supabase.from("site_settings").update(payload).eq("id", 1);
    setSaving(false);
    if (updateError) {
      setError("No se pudieron guardar los ajustes. Verifica tus permisos.");
      return;
    }
    setMessage("Ajustes guardados. La tienda ya los refleja.");
    await refresh();
  };

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>Ajustes</h1>
          <p>Estos datos alimentan la tienda: WhatsApp, envíos, pagos, tasa, hero y SEO.</p>
        </div>
      </div>

      {message && <div className="adm-notice adm-notice--success">{message}</div>}
      {error && <div className="adm-notice adm-notice--error">{error}</div>}

      <form className="adm-form" onSubmit={handleSave}>
        <div className="adm-grid adm-grid--2">
          <div className="adm-card">
            <div className="adm-card__title" style={{ marginBottom: 14 }}>Negocio</div>
            <div className="adm-form">
              <div className="adm-field">
                <label className="adm-label">Nombre de la tienda</label>
                <input className="adm-input" value={form.store_name} onChange={update("store_name")} />
              </div>
              <div className="adm-form__row">
                <div className="adm-field">
                  <label className="adm-label">WhatsApp</label>
                  <input className="adm-input" value={form.whatsapp} onChange={update("whatsapp")} placeholder="58412..." />
                </div>
                <div className="adm-field">
                  <label className="adm-label">Instagram</label>
                  <input className="adm-input" value={form.instagram} onChange={update("instagram")} placeholder="pixelxplush" />
                </div>
              </div>
              <div className="adm-field">
                <label className="adm-label">Correo</label>
                <input className="adm-input" type="email" value={form.email} onChange={update("email")} />
              </div>
              <div className="adm-field">
                <label className="adm-label">Horario</label>
                <input className="adm-input" value={form.hours} onChange={update("hours")} placeholder="Lun–Sáb..." />
              </div>
            </div>
          </div>

          <div className="adm-card">
            <div className="adm-card__title" style={{ marginBottom: 14 }}>Pagos y envíos</div>
            <div className="adm-form">
              <div className="adm-field">
                <label className="adm-label">Métodos de pago (coma)</label>
                <input className="adm-input" value={form.payments} onChange={update("payments")} placeholder="Pago Móvil, Zelle, Binance" />
              </div>
              <div className="adm-field">
                <label className="adm-label">Agencias nacionales (coma)</label>
                <input className="adm-input" value={form.national_agencies} onChange={update("national_agencies")} placeholder="MRW, Tealca, Zoom" />
              </div>
              <div className="adm-field">
                <label className="adm-label">Nota ruta nacional</label>
                <textarea className="adm-textarea" value={form.national_note} onChange={update("national_note")} />
              </div>
              <div className="adm-field">
                <label className="adm-label">Nota ruta Maracaibo</label>
                <textarea className="adm-textarea" value={form.maracaibo_note} onChange={update("maracaibo_note")} />
              </div>
            </div>
          </div>
        </div>

        <div className="adm-card">
          <div className="adm-card__head">
            <div>
              <div className="adm-card__title">Tasa euro</div>
              <div className="adm-table__meta">
                {rateLoading
                  ? "Consultando tasa..."
                  : liveRate
                    ? `Actual: ${formatRate(liveRate)} Bs/$ · ${rateSource || "auto"}`
                    : "Sin tasa disponible"}
              </div>
            </div>
            <button
              type="button"
              className="adm-btn adm-btn--ghost adm-btn--sm"
              onClick={() => refreshRate({ force: true })}
              disabled={rateLoading}
            >
              <RefreshCw size={12} /> Actualizar
            </button>
          </div>
          <div className="adm-form">
            <div className="adm-form__row">
              <div className="adm-field">
                <label className="adm-label">Tasa manual de respaldo (Bs/$)</label>
                <input
                  className="adm-input"
                  type="number"
                  step="0.0001"
                  min="0"
                  value={form.exchange_rate}
                  onChange={update("exchange_rate")}
                  placeholder="Ej. 123.4567"
                />
              </div>
              <div className="adm-field" style={{ justifyContent: "end" }}>
                <label className="adm-checkbox">
                  <input
                    type="checkbox"
                    checked={form.exchange_rate_manual}
                    onChange={updateCheck("exchange_rate_manual")}
                  />
                  Usar tasa manual en la tienda
                </label>
              </div>
            </div>
            <p className="adm-table__meta">
              La tienda usa la tasa automática de DolarAPI. Si falla, usa esta tasa manual.
              {rateUpdatedAt ? ` Última actualización: ${new Date(rateUpdatedAt).toLocaleString("es-VE")}.` : ""}
            </p>
            {rateError && <div className="adm-notice adm-notice--error">{rateError}</div>}
          </div>
        </div>

        <div className="adm-card">
          <div className="adm-card__title" style={{ marginBottom: 14 }}>Hero de la tienda</div>
          <div className="adm-form">
            <div className="adm-form__row">
              <div className="adm-field">
                <label className="adm-label">Badge</label>
                <input className="adm-input" value={form.hero_badge} onChange={update("hero_badge")} />
              </div>
              <div className="adm-field">
                <label className="adm-label">Título</label>
                <input className="adm-input" value={form.hero_title} onChange={update("hero_title")} />
              </div>
            </div>
            <div className="adm-form__row">
              <div className="adm-field">
                <label className="adm-label">Acento</label>
                <input className="adm-input" value={form.hero_accent} onChange={update("hero_accent")} />
              </div>
              <div className="adm-field">
                <label className="adm-label">Subtítulo</label>
                <input className="adm-input" value={form.hero_subtitle} onChange={update("hero_subtitle")} />
              </div>
            </div>
          </div>
        </div>

        <div className="adm-card">
          <div className="adm-card__title" style={{ marginBottom: 14 }}>SEO por defecto</div>
          <div className="adm-form">
            <div className="adm-field">
              <label className="adm-label">Título</label>
              <input className="adm-input" value={form.seo_title} onChange={update("seo_title")} />
              <span className="adm-table__meta">
                {String(form.seo_title || "").length}/60 caracteres recomendados
              </span>
            </div>
            <div className="adm-field">
              <label className="adm-label">Descripción</label>
              <textarea className="adm-textarea" value={form.seo_description} onChange={update("seo_description")} />
              <span className="adm-table__meta">
                {String(form.seo_description || "").length}/160 caracteres recomendados
              </span>
            </div>
          </div>
        </div>

        <div className="adm-actions">
          <button type="submit" className="adm-btn" disabled={saving}>
            <Save size={14} /> {saving ? "Guardando..." : "Guardar ajustes"}
          </button>
        </div>
      </form>
    </>
  );
}
