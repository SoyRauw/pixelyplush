export default function PixelLoader({
  label = "Cargando...",
  compact = false,
  className = "",
}) {
  return (
    <div
      className={`arc-pixel-loader${compact ? " is-compact" : ""}${
        className ? ` ${className}` : ""
      }`}
      role="status"
      aria-live="polite"
    >
      <span className="arc-pixel-snake" aria-hidden="true">
        {Array.from({ length: 7 }).map((_, index) => (
          <span key={index} style={{ animationDelay: `${index * 110}ms` }} />
        ))}
      </span>
      {label ? <span className="arc-pixel-loader__label">{label}</span> : null}
    </div>
  );
}
