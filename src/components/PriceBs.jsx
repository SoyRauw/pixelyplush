import { useRate } from "../context/RateContext";
import { formatBs, formatRate } from "../lib/rate";

export default function BsPrice({ usd, ceil = false, className = "" }) {
  const { rate, usdToBs, bsCeilFromUsd } = useRate();
  if (!rate) return null;
  const value = ceil ? bsCeilFromUsd(usd) : usdToBs(usd);
  if (value === null) return null;
  return (
    <span
      className={`arc-bs-price ${className}`.trim()}
      title={`Tasa euro: ${formatRate(rate)} Bs/$`}
    >
      {formatBs(value)}
    </span>
  );
}

export function RefTag({ className = "" }) {
  return (
    <span className={`arc-ref-tag ${className}`.trim()} title="Precio de referencia en dólares">
      REF
    </span>
  );
}

export function RateNote({ className = "" }) {
  const { rate, source, loading } = useRate();
  if (loading && !rate) return null;
  if (!rate) return null;
  return (
    <span className={`arc-rate-note ${className}`.trim()}>
      Tasa euro: {formatRate(rate)} Bs/$
      {source === "manual" ? " · manual" : ""}
    </span>
  );
}
