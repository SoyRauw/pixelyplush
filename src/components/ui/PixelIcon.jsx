const ICONS = {
  backpack: (
    <>
      <path d="M2 5h2V3h8v2h2v9H2z" fill="currentColor" />
      <path d="M5 7h6v5H5z" fill="var(--arc-panel, #241338)" />
      <path d="M6 2h4v2H6z" fill="currentColor" />
      <path d="M4 12h2v2H4zM10 12h2v2h-2z" fill="var(--arc-panel, #241338)" />
    </>
  ),
  coin: (
    <>
      <path d="M5 1h6v2H5zM3 3h2v2H3zM11 3h2v2h-2zM2 5h12v6H2zM3 11h2v2H3zM11 11h2v2h-2zM5 13h6v2H5z" fill="currentColor" />
      <path d="M6 5h4v2H6zM7 7h2v4H7z" fill="var(--arc-bg, #14091f)" />
    </>
  ),
  heart: (
    <path d="M2 3h4v2H2zM10 3h4v2h-4zM1 5h3v3H1zM12 5h3v3h-3zM2 8h3v3H2zM11 8h3v3h-3zM3 11h3v2H3zM10 11h3v2h-3zM5 13h6v1H5z" fill="currentColor" />
  ),
  search: (
    <>
      <path d="M3 2h8v2H3zM2 4h2v6H2zM10 4h2v6h-2zM3 10h8v2H3z" fill="currentColor" />
      <path d="M11 11h2v2h-2zM13 13h2v2h-2z" fill="currentColor" />
    </>
  ),
  menu: (
    <path d="M2 3h12v2H2zM2 7h12v2H2zM2 11h12v2H2z" fill="currentColor" />
  ),
  close: (
    <path d="M3 2h2v2H3zM11 2h2v2h-2zM5 4h2v2H5zM9 4h2v2H9zM7 6h2v4H7zM5 10h2v2H5zM9 10h2v2H9zM3 12h2v2H3zM11 12h2v2h-2z" fill="currentColor" />
  ),
  arrowRight: (
    <path d="M2 7h8V5h2v2h2v2h-2v2h-2v2H2V7z" fill="currentColor" />
  ),
  arrowLeft: (
    <path d="M14 7H6V5H4v2H2v2h2v2h2v2h8V7z" fill="currentColor" />
  ),
  check: (
    <path d="M2 8h2v2H2zM4 10h2v2H4zM6 12h2v2H6zM8 10h2v2H8zM10 8h2v2h-2zM12 6h2v2h-2z" fill="currentColor" />
  ),
  truck: (
    <>
      <path d="M1 4h8v7H1zM9 6h3v5H9zM12 8h2v3h-2z" fill="currentColor" />
      <path d="M3 11h2v3H3zM10 11h2v3h-2z" fill="currentColor" />
      <path d="M4 7h3v2H4z" fill="var(--arc-panel, #241338)" />
    </>
  ),
  pokeball: (
    <>
      <path d="M5 1h6v2H5zM3 3h2v2H3zM11 3h2v2h-2zM2 5h12v6H2zM3 11h2v2H3zM11 11h2v2h-2zM5 13h6v2H5z" fill="currentColor" />
      <path d="M2 7h12v2H2zM6 6h4v4H6z" fill="var(--arc-panel, #241338)" />
    </>
  ),
  star: (
    <path d="M6 1h4v2H6zM5 3h6v2H5zM1 5h14v3H1zM4 8h8v2H4zM3 10h2v3H3zM11 10h2v3h-2z" fill="currentColor" />
  ),
};

export default function PixelIcon({ name, size = 18, className = "", label }) {
  const icon = ICONS[name] || ICONS.star;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      shapeRendering="crispEdges"
      className={className}
      aria-hidden={label ? undefined : "true"}
      role={label ? "img" : undefined}
      aria-label={label}
      focusable="false"
    >
      {icon}
    </svg>
  );
}
