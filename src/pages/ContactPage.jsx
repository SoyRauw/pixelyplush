import { useState } from "react";
import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { buildWhatsAppUrl } from "../lib/format";
import { STORE_LOCATION } from "../lib/seo";
import Seo from "../components/Seo";

export default function ContactPage() {
  const { settings } = useSettings();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  const whatsapp = buildWhatsAppUrl(
    settings.whatsapp,
    name || message
      ? `¡Hola Pixel & Plush! Soy ${name || "un entrenador"}. ${message}`
      : "¡Hola Pixel & Plush! Quiero información sobre un producto."
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    window.open(whatsapp, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="arc-app">
      <Seo
        title="Contacto y ubicación | Pixel & Plush"
        description="Escríbenos por WhatsApp o Instagram. Visítanos en Elite Store Mens, C.C. Lago Mall, piso 1, Maracaibo. Delivery y envíos a toda Venezuela."
        path="/contacto"
      />

      <main className="arc-main">
        <div className="arc-container arc-page">
          <div className="arc-page-head">
            <div className="arc-eyebrow">▶ Jugador 2 se une</div>
            <h1 className="arc-title arc-title--lg">Contacto</h1>
            <p className="arc-subtitle" style={{ marginLeft: "auto", marginRight: "auto" }}>
              ¿Un pedido especial, una reposición o una duda? Escríbenos.
            </p>
          </div>

          <div className="arc-contact-grid">
            <div className="arc-contact-card">
              <h2>Canales directos</h2>
              <p>
                La vía más rápida es WhatsApp. También puedes escribirnos por
                Instagram.
              </p>
              <div className="arc-btn-row" style={{ marginTop: 18 }}>
                <a href={whatsapp} target="_blank" rel="noreferrer" className="arc-btn arc-btn--whatsapp">
                  WhatsApp
                </a>
                <a
                  href={`https://www.instagram.com/${settings.instagram || "pixelxplush"}/`}
                  target="_blank"
                  rel="noreferrer"
                  className="arc-btn arc-btn--ghost"
                >
                  Instagram
                </a>
              </div>
              <div style={{ marginTop: 22 }}>
                <p>
                  <strong>Ubicación:</strong> {STORE_LOCATION.display}.
                </p>
                {settings.hours && <p><strong>Horario:</strong> {settings.hours}</p>}
                {settings.email && <p><strong>Correo:</strong> {settings.email}</p>}
                <p><strong>Atención:</strong> online, delivery en Maracaibo y envíos nacionales.</p>
              </div>
            </div>

            <form className="arc-contact-card arc-form" onSubmit={handleSubmit}>
              <h2>Envíanos un mensaje</h2>
              <div className="arc-field">
                <label className="arc-label" htmlFor="ct-name">Tu nombre</label>
                <input
                  id="ct-name"
                  className="arc-input"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  autoComplete="name"
                  placeholder="Nombre de entrenador"
                />
              </div>
              <div className="arc-field">
                <label className="arc-label" htmlFor="ct-message">Mensaje</label>
                <textarea
                  id="ct-message"
                  className="arc-input arc-textarea"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  placeholder="Cuéntanos qué producto buscas..."
                />
              </div>
              <button type="submit" className="arc-btn">
                Abrir WhatsApp
              </button>
              <p className="arc-muted" style={{ fontSize: 13 }}>
                Esto abre WhatsApp con tu mensaje listo para enviar. No guardamos
                tus datos en la web.
              </p>
            </form>
          </div>

          <div className="arc-contact-card" style={{ marginTop: 28 }}>
            <div className="arc-eyebrow">▶ Entregas</div>
            <h2>Envíos y retiro coordinado</h2>
            <p>
              Coordinamos envíos nacionales por MRW, Tealca, Zoom o Domesa, y
              entregas en Maracaibo según tu zona. Si prefieres retirar,
              acordamos el punto y horario por WhatsApp.
            </p>
            <div className="arc-btn-row" style={{ marginTop: 16 }}>
              <Link to="/envios" className="arc-btn arc-btn--ghost">
                Ver rutas de entrega
              </Link>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
