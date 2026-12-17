import { createContext, useContext, useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

const DEFAULT_SETTINGS = {
  store_name: "Pixel & Plush",
  whatsapp: "584120445559",
  instagram: "pixelxplush",
  exchange_rate: null,
  exchange_rate_manual: false,
  exchange_rate_updated_at: null,
  shipping: {
    national: {
      label: "RUTA NACIONAL",
      agencies: ["MRW", "Tealca", "Zoom", "Domesa"],
      note: "El costo de envío lo cancela el destinatario al retirar. Te enviamos el número de guía.",
    },
    maracaibo: {
      label: "RUTA MARACAIBO",
      note: "Delivery a la puerta con costo adicional según tu zona. Coordinamos horario.",
    },
  },
  payments: ["Pago Móvil", "Zelle", "Binance", "Efectivo", "Transferencia"],
  seo: {
    title: "Peluches y bolsos geek en Venezuela | Pixel & Plush",
    description: "Peluches, bolsos y coleccionables geek en Maracaibo y con envíos a toda Venezuela. Stock real, fotos reales y atención por WhatsApp.",
  },
  hero: {
    badge: "NUEVA COLECCIÓN 2026",
    title: "Abraza tu pasión.",
    accent: "Colecciona leyendas.",
    subtitle: "Peluches, bolsos y coleccionables para la comunidad geek y otaku. Envíos a toda Venezuela.",
  },
};

const SettingsContext = createContext({
  settings: DEFAULT_SETTINGS,
  loading: false,
  refresh: () => {},
});

export const useSettings = () => useContext(SettingsContext);

export function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    const { data, error } = await supabase
      .from("site_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();

    if (!error && data) {
      setSettings({
        ...DEFAULT_SETTINGS,
        ...data,
        shipping: data.shipping || DEFAULT_SETTINGS.shipping,
        payments: Array.isArray(data.payments) ? data.payments : DEFAULT_SETTINGS.payments,
        seo: data.seo || DEFAULT_SETTINGS.seo,
        hero: data.hero || DEFAULT_SETTINGS.hero,
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    refresh();
  }, []);

  return (
    <SettingsContext.Provider value={{ settings, loading, refresh }}>
      {children}
    </SettingsContext.Provider>
  );
}
