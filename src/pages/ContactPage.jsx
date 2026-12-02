import { useState } from "react";
import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useSettings } from "../context/SettingsContext";
import { buildWhatsAppUrl } from "../lib/format";

const MAP_URL =
  "https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d6593.5661642322775!2d-71.6312411296884!3d10.691383330860171!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x8e899ecd22a1b721%3A0xd2cfab5751fcd5cc!2sUniversidad%20Privada%20Dr.%20Rafael%20Belloso%20Chac%C3%ADn!5e0!3m2!1ses!2sve!4v1772414973374!5m2!1ses!2sve";

export default function ContactPage() {
  const { settings } = useSettings();
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  const whatsapp = buildWhatsAppUrl(
    settings.whatsapp,
    name || message
      ? `¡Hola Pixel & Plush! Soy ${name || "un entrenador"}. ${message}`
      : "¡Hola Pixel & Plush! Quiero información sobre un peluche."
  );

  const handleSubmit = (event) => {
    event.preventDefault();
    window.open(whatsapp, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="arc-app">
      <Helmet>
        <title>Contacto y ubicación | Pixel &amp; Plush</title>
        <meta
          name="description"
          content="Escríbenos por WhatsApp o Instagram, o visítanos en URBE, Maracaibo. Atención directa para tu pedido de peluches Pokémon."
        />
        <link rel="canonical" href="https://pixelyplush.web.app/contacto" />
      </Helmet>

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
                <p><strong>Ubicación:</strong> {settings.address || "URBE, Maracaibo, Venezuela"}</p>
                {settings.hours && <p><strong>Horario:</strong> {settings.hours}</p>}
                {settings.email && <p><strong>Correo:</strong> {settings.email}</p>}
                <p><strong>Zona:</strong> URBE · Retiro</p>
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
                  placeholder="Cuéntanos qué peluche buscas..."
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

          <div style={{ marginTop: 28 }}>
            <div className="arc-eyebrow">▶ Zona: URBE</div>
            <iframe
              src={MAP_URL}
              title="Mapa de URBE, Maracaibo"
              className="arc-map"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
            <p className="arc-muted" style={{ marginTop: 10 }}>
              Si el mapa no carga, escríbenos por WhatsApp y te compartimos la
              ubicación exacta. También puedes{" "}
              <Link to="/envios" style={{ color: "var(--arc-cyan)" }}>
                revisar las rutas de entrega
              </Link>.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
