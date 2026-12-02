import { Link } from "react-router-dom";

export default function HomeLore({ settings }) {
  return (
    <section className="arc-section arc-section--panel">
      <div className="arc-container">
        <div className="arc-lore">
          <div className="arc-lore__box">
            <div className="arc-eyebrow">▶ Ficha de jugador</div>
            <h2>Pixel &amp; Plush</h2>
            <p>
              Somos una tienda de Maracaibo para la comunidad geek y otaku.
              Seleccionamos peluches Pokémon para coleccionar, regalar y
              abrazar. Cada pieza pasa por nuestras manos antes de llegar a las
              tuyas.
            </p>
            <div className="arc-btn-row" style={{ marginTop: 18 }}>
              <Link to="/nosotros" className="arc-btn arc-btn--ghost">
                Leer nuestra historia
              </Link>
              <a
                href={`https://www.instagram.com/${settings.instagram || "pixelxplush"}/`}
                target="_blank"
                rel="noreferrer"
                className="arc-link-arrow"
              >
                @{settings.instagram || "pixelxplush"}
              </a>
            </div>
          </div>
          <img
            src="/assets/pikachu.webp"
            alt="Peluche de Pikachu"
            className="arc-lore__image"
            loading="lazy"
          />
        </div>
      </div>
    </section>
  );
}
