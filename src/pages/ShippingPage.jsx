import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { buildWhatsAppUrl } from "../lib/format";
import { STORE_LOCATION } from "../lib/seo";
import Seo from "../components/Seo";

export default function ShippingPage() {
  const { settings } = useSettings();
  const national = settings.shipping?.national || {};
  const maracaibo = settings.shipping?.maracaibo || {};
  const whatsapp = buildWhatsAppUrl(
    settings.whatsapp,
    "¡Hola Pixel & Plush! Tengo una pregunta sobre envíos."
  );

  return (
    <div className="arc-app">
      <Seo
        title="Envíos y delivery en Venezuela | Pixel & Plush"
        description="Envíos nacionales por MRW, Tealca, Zoom y Domesa, delivery en Maracaibo y retiro en Elite Store Mens, C.C. Lago Mall, piso 1. Coordinamos todo por WhatsApp."
        path="/envios"
      />

      <main className="arc-main">
        <div className="arc-container arc-page">
          <div className="arc-page-head">
            <div className="arc-eyebrow">▶ Mapa del mundo</div>
            <h1 className="arc-title arc-title--lg">Rutas de entrega</h1>
            <p className="arc-subtitle" style={{ marginLeft: "auto", marginRight: "auto" }}>
              Elegimos la ruta contigo. Tú eliges la agencia o el delivery;
              nosotros empacamos con cuidado.
            </p>
          </div>

          <div className="arc-routes">
            <div className="arc-route">
              <div className="arc-eyebrow">▶ Ruta 01</div>
              <h2>{national.label || "RUTA NACIONAL"}</h2>
              <p>
                Enviamos a toda Venezuela a través de la agencia de encomiendas
                que prefieras.
              </p>
              <ul>
                {(national.agencies || ["MRW", "Tealca", "Zoom", "Domesa"]).map((agency) => (
                  <li key={agency}>{agency}</li>
                ))}
                <li>El costo de envío lo cancela el destinatario al retirar.</li>
                <li>Te enviamos el número de guía para rastrear tu pedido.</li>
              </ul>
            </div>

            <div className="arc-route">
              <div className="arc-eyebrow">▶ Ruta 02</div>
              <h2>{maracaibo.label || "RUTA MARACAIBO"}</h2>
              <p>
                ¿Estás en Maracaibo? Te lo llevamos a tu puerta con un costo
                adicional según tu zona.
              </p>
              <ul>
                <li>Cobertura en Maracaibo.</li>
                <li>Coordinamos el costo según zona y distancia.</li>
                <li>Entrega rápida con horario coordinado.</li>
                <li>Pago al recibir o transferencia previa.</li>
                <li>
                  Retiro coordinado en {STORE_LOCATION.display}.
                </li>
              </ul>
            </div>
          </div>

          <div className="arc-two-col" style={{ marginTop: 28 }}>
            <div className="arc-contact-card">
              <h2>Preparación y empaque</h2>
              <p>
                Revisamos cada producto, lo protegemos y lo empacamos para que
                llegue limpio y sin daños. Si es un regalo, avísanos por WhatsApp.
              </p>
            </div>
            <div className="arc-contact-card">
              <h2>Pagos disponibles</h2>
              <p>
                {(settings.payments || []).join(" · ")}. Coordinamos el método
                contigo al confirmar el pedido.
              </p>
            </div>
          </div>

          <div style={{ textAlign: "center", marginTop: 32 }}>
            <a href={whatsapp} target="_blank" rel="noreferrer" className="arc-btn arc-btn--whatsapp">
              Preguntar por WhatsApp
            </a>
            <Link to="/faq" className="arc-link-arrow" style={{ marginLeft: 18 }}>
              Ver preguntas frecuentes
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
