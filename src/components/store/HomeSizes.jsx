import { Link } from "react-router-dom";
import { useMemo } from "react";
import { SizeGridSkeleton } from "../ui/Skeletons";

const GROUPS = [
  { key: "mini", label: "MINI", range: "≤ 25 CM", min: 0, max: 25 },
  { key: "medium", label: "MEDIANO", range: "26–45 CM", min: 26, max: 45 },
  { key: "large", label: "GRANDE", range: "46–60 CM", min: 46, max: 60 },
  { key: "xl", label: "XL", range: "60+ CM", min: 61, max: 999 },
];

export default function HomeSizes({ products, loading = false }) {
  const groups = useMemo(
    () =>
      GROUPS.map((group) => ({
        ...group,
        count: products.filter(
          (product) =>
            Number(product.size_cm) >= group.min && Number(product.size_cm) <= group.max
        ).length,
      })),
    [products]
  );

  if (!loading && products.length === 0) return null;

  return (
    <section className="arc-section">
      <div className="arc-container">
        <div className="arc-section-head arc-section-head--center">
          <div className="arc-eyebrow">▶ Filtro rápido</div>
          <h2 className="arc-title">Selecciona tu tamaño</h2>
          <p className="arc-subtitle">
            Del mini de escritorio al abrazo gigante. Todos los tamaños están en cm.
          </p>
        </div>
        {loading ? (
          <SizeGridSkeleton />
        ) : (
          <div className="arc-products">
            {groups.map((group) => (
              <Link
                key={group.key}
                to={`/tienda?size=${group.key}`}
                className="arc-card arc-card--pad"
                style={{ textAlign: "center" }}
              >
                <div className="arc-display" style={{ fontSize: 24, color: "var(--arc-coin)" }}>
                  {group.count}
                </div>
                <div
                  className="arc-display"
                  style={{ fontSize: 10, color: "var(--arc-lav)", marginTop: 8 }}
                >
                  {group.label}
                </div>
                <div className="arc-muted" style={{ fontSize: 14, marginTop: 4 }}>
                  {group.range}
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
