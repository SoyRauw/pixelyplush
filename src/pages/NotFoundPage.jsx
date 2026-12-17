import { Link } from "react-router-dom";
import Seo from "../components/Seo";

export default function NotFoundPage() {
  return (
    <div className="arc-app">
      <Seo
        title="Pantalla no encontrada | Pixel & Plush"
        description="La página que buscas no existe o cambió de enlace."
        path="/"
        noindex
        canonical={false}
      />
      <main className="arc-main">
        <div className="arc-container arc-page">
          <div className="arc-empty" style={{ marginTop: 48 }}>
            <div className="arc-empty__icon" aria-hidden="true">▣</div>
            <h3 style={{ fontSize: 18 }}>404 · Pantalla no encontrada</h3>
            <p>Este nivel no existe o el enlace cambió.</p>
            <div className="arc-btn-row" style={{ justifyContent: "center" }}>
              <Link to="/" className="arc-btn arc-btn--sm">
                Volver al inicio
              </Link>
              <Link to="/tienda" className="arc-btn arc-btn--ghost arc-btn--sm">
                Ir a la tienda
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
