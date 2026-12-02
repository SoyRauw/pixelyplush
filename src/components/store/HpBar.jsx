import { stockSegments } from "../../lib/format";

export default function HpBar({ stock, showLabel = true }) {
  const hp = stockSegments(stock);
  return (
    <span
      className={`arc-hp${hp.low ? " arc-hp--low" : ""}`}
      aria-label={hp.out ? "Agotado" : `Stock: ${stock} unidades`}
    >
      <span className="arc-hp__bar" aria-hidden="true">
        {Array.from({ length: hp.total }).map((_, index) => (
          <span
            key={index}
            className={`arc-hp__segment${index >= hp.filled ? " is-off" : ""}`}
          />
        ))}
      </span>
      {showLabel && hp.low && <span className="arc-last-one">¡ÚLTIMO!</span>}
      {showLabel && !hp.low && (
        <span className="arc-hp__label">{hp.out ? "AGOTADO" : `x${stock}`}</span>
      )}
    </span>
  );
}
