import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useSettings } from "./SettingsContext";
import {
  bsCeilFromUsd,
  cacheIsFresh,
  fetchEuroRate,
  formatBs,
  formatRate,
  readRateCache,
  saveRateCache,
  usdToBs,
} from "../lib/rate";

const RateContext = createContext({
  rate: null,
  source: null,
  updatedAt: null,
  loading: true,
  error: "",
  refresh: async () => {},
  usdToBs: () => null,
  bsCeilFromUsd: () => null,
  formatBs,
  formatRate,
});

export const useRate = () => useContext(RateContext);

export function RateProvider({ children }) {
  const { settings, loading: settingsLoading } = useSettings();
  const cached = useMemo(() => readRateCache(), []);
  const [state, setState] = useState(() => {
    if (cached?.rate) {
      return {
        rate: Number(cached.rate),
        source: cached.source || "cache",
        updatedAt: cached.updatedAt || null,
        loading: true,
        error: "",
      };
    }
    return { rate: null, source: null, updatedAt: null, loading: true, error: "" };
  });

  const manualRate = Number(settings.exchange_rate) || 0;
  const manualEnabled = Boolean(settings.exchange_rate_manual) && manualRate > 0;

  const refresh = useCallback(
    async ({ force = false } = {}) => {
      if (manualEnabled) {
        setState({
          rate: manualRate,
          source: "manual",
          updatedAt: settings.exchange_rate_updated_at || null,
          loading: false,
          error: "",
        });
        return;
      }

      const cache = readRateCache();
      if (!force && cacheIsFresh(cache)) {
        setState({
          rate: Number(cache.rate),
          source: cache.source || "cache",
          updatedAt: cache.updatedAt || null,
          loading: false,
          error: "",
        });
        return;
      }

      setState((prev) => ({ ...prev, loading: true, error: "" }));
      try {
        const next = await fetchEuroRate();
        saveRateCache({ ...next, fetchedAt: Date.now() });
        setState({ ...next, loading: false, error: "" });
      } catch (error) {
        const fallback = readRateCache();
        if (fallback?.rate) {
          setState({
            rate: Number(fallback.rate),
            source: fallback.source || "cache",
            updatedAt: fallback.updatedAt || null,
            loading: false,
            error: "No se pudo actualizar la tasa; usando la última guardada.",
          });
          return;
        }
        if (manualRate > 0) {
          setState({
            rate: manualRate,
            source: "manual",
            updatedAt: settings.exchange_rate_updated_at || null,
            loading: false,
            error: "No se pudo consultar la tasa; usando la tasa manual.",
          });
          return;
        }
        setState({
          rate: null,
          source: null,
          updatedAt: null,
          loading: false,
          error: error?.message || "No se pudo consultar la tasa euro.",
        });
      }
    },
    [manualEnabled, manualRate, settings.exchange_rate_updated_at]
  );

  useEffect(() => {
    if (settingsLoading) return;
    refresh();
  }, [settingsLoading, refresh]);

  const value = useMemo(
    () => ({
      ...state,
      refresh,
      usdToBs: (usd) => usdToBs(usd, state.rate),
      bsCeilFromUsd: (usd) => bsCeilFromUsd(usd, state.rate),
      formatBs,
      formatRate,
    }),
    [state, refresh]
  );

  return <RateContext.Provider value={value}>{children}</RateContext.Provider>;
}
