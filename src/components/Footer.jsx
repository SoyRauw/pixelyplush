import { Link } from "react-router-dom";
import { useSettings } from "../context/SettingsContext";
import { useCategories } from "../context/CategoriesContext";
import { buildWhatsAppUrl } from "../lib/format";
import { STORE_LOCATION } from "../lib/seo";
import { RateNote } from "./PriceBs";

export default function Footer() {
  const { settings } = useSettings();
  const { categories } = useCategories();
  const year = new Date().getFullYear();
  const whatsapp = buildWhatsAppUrl(
    settings.whatsapp,
    "¡Hola Pixel & Plush! Quiero información sobre un producto."
  );

  return (
    <div className="arc-footer">
      <div className="arc-container">
        <div className="arc-footer__grid">
          <div>
            <div className="arc-footer__brand">Pixel &amp; Plush</div>
            <p>
              Peluches, bolsos y coleccionables para la comunidad geek y otaku.
              Envíos a toda Venezuela.
            </p>
            <p style={{ marginTop: 8 }}>{STORE_LOCATION.display}.</p>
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
              <Link to="/tienda">Todos los productos</Link>
              {categories.map((category) => (
                <Link key={category.id} to={`/categoria/${category.slug}`}>
                  {category.name}
                </Link>
              ))}
              <Link to="/guias">Guías de compra</Link>
              <Link to="/tienda?has3d=1">Con 3D/AR</Link>
              <Link to="/envios">Envíos y delivery</Link>
            </div>
          </div>

          <div>
            <div className="arc-footer__title">Ayuda</div>
            <div className="arc-footer__links">
              <Link to="/guias">Guías de compra</Link>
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
              <Link to="/contacto">Escríbenos</Link>
              <Link to="/nosotros">Sobre nosotros</Link>
            </div>
          </div>
        </div>

        <div className="arc-footer__bottom">
          <span>© {year} Pixel &amp; Plush · Créditos</span>
          <span className="arc-footer__rate">
            <RateNote />
            <span>Hecho con pixeles y coleccionables</span>
          </span>
        </div>
      </div>
    </div>
  );
}
