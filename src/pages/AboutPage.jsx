import { Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { useSettings } from "../context/SettingsContext";

export default function AboutPage() {
  const { settings } = useSettings();
  const instagram = `https://www.instagram.com/${settings.instagram || "pixelxplush"}/`;

  return (
    <div className="arc-app">
      <Helmet>
        <title>Nosotros | Pixel &amp; Plush</title>
        <meta
          name="description"
          content="Conoce Pixel & Plush: una tienda de Maracaibo para la comunidad geek y otaku, especializada en peluches Pokémon de colección."
        />
        <link rel="canonical" href="https://pixelyplush.web.app/nosotros" />
      </Helmet>

      <main className="arc-main">
        <div className="arc-container arc-page">
          <div className="arc-page-head">
            <div className="arc-eyebrow">▶ Ficha de jugador</div>
            <h1 className="arc-title arc-title--lg">Pixel &amp; Plush</h1>
            <p className="arc-subtitle" style={{ marginLeft: "auto", marginRight: "auto" }}>
              Una tienda de Maracaibo para quienes coleccionan con cariño.
            </p>
          </div>

          <div className="arc-lore">
            <img
              src="/assets/background.webp"
              alt="Colección de peluches Pixel & Plush"
              className="arc-lore__image"
              loading="lazy"
            />
            <div className="arc-lore__box">
              <h2>Nuestra historia</h2>
              <p>
                Pixel &amp; Plush nace de la comunidad geek y otaku de Maracaibo.
                Empezamos seleccionando peluches que nos gustaban de verdad:
                personajes reconocibles, texturas suaves y tamaños para todos
                los espacios.
              </p>
              <p style={{ marginTop: 12 }}>
                Hoy curamos una colección de peluches Pokémon para coleccionar,
                regalar y abrazar. Cada pieza pasa por nuestras manos antes de
                llegar a las tuyas.
              </p>
            </div>
          </div>

          <div className="arc-two-col" style={{ marginTop: 28 }}>
            <div className="arc-contact-card">
              <h2>Lo que nos importa</h2>
              <p>
                Selección honesta, stock real, empaque cuidadoso y atención
                directa. Si algo no está disponible, te lo decimos; si llega una
                reposición, te avisamos.
              </p>
            </div>
            <div className="arc-contact-card">
              <h2>Comunidad</h2>
              <p>
                Comparte tu colección con <strong>@{settings.instagram || "pixelxplush"}</strong>.
                Nos encanta ver dónde vive cada peluche.
              </p>
              <div className="arc-btn-row" style={{ marginTop: 16 }}>
                <a href={instagram} target="_blank" rel="noreferrer" className="arc-btn arc-btn--ghost">
                  Instagram
                </a>
                <Link to="/contacto" className="arc-btn arc-btn--ghost">
                  Contacto
                </Link>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
