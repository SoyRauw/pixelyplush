import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { buildWhatsAppUrl } from "../lib/format";

export default function Footer() {
  const { settings } = useSettings();
  const year = new Date().getFullYear();
  const whatsapp = buildWhatsAppUrl(
    settings.whatsapp,
    "¡Hola Pixel & Plush! Quiero información sobre un peluche."
  );

  return (
    <div className="arc-footer">
      <div className="arc-container">
        <div className="arc-footer__grid">
          <div>
            <div className="arc-footer__brand">Pixel &amp; Plush</div>
            <p>
              Peluches Pokémon de colección, modelos 3D/AR y envíos a toda
              Venezuela. Abraza tu pasión, colecciona leyendas.
            </p>
            <div className="arc-footer__payments">
              {(settings.payments || []).map((method) => (
                <span key={method} className="arc-footer__payment">
                  {method}
                </span>
              ))}
            </div>
          </div>

          <div>
            <div className="arc-footer__title">Tienda</div>
            <div className="arc-footer__links">
              <Link to="/tienda">Todos los peluches</Link>
              <Link to="/tienda?featured=1">Destacados</Link>
              <Link to="/tienda?has3d=1">Con 3D/AR</Link>
              <Link to="/envios">Envíos y delivery</Link>
            </div>
          </div>

          <div>
            <div className="arc-footer__title">Ayuda</div>
            <div className="arc-footer__links">
              <Link to="/faq">Preguntas frecuentes</Link>
              <Link to="/devoluciones">Devoluciones</Link>
              <Link to="/privacidad">Privacidad</Link>
              <Link to="/terminos">Términos</Link>
            </div>
          </div>

          <div>
            <div className="arc-footer__title">Contacto</div>
            <div className="arc-footer__links">
              <a href={whatsapp} target="_blank" rel="noreferrer">
                WhatsApp
              </a>
              <a
                href={`https://www.instagram.com/${settings.instagram || "pixelxplush"}/`}
                target="_blank"
                rel="noreferrer"
              >
                Instagram
              </a>
              <Link to="/contacto">Ubicación URBE</Link>
              <Link to="/nosotros">Sobre nosotros</Link>
            </div>
          </div>
        </div>

        <div className="arc-footer__bottom">
          <span>© {year} Pixel &amp; Plush · Créditos</span>
          <span>Hecho con pixeles y peluches · Maracaibo, Venezuela</span>
        </div>
      </div>
    </div>
  );
}
