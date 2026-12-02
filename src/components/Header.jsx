import { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { useSettings } from "../context/SettingsContext";
import { buildWhatsAppUrl } from "../lib/format";
import PixelIcon from "./ui/PixelIcon";

const NAV_ITEMS = [
  { to: "/", label: "Inicio", end: true },
  { to: "/tienda", label: "Peluches" },
  { to: "/envios", label: "Envíos" },
  { to: "/nosotros", label: "Nosotros" },
  { to: "/contacto", label: "Contacto" },
];

export default function Header() {
  const [menuOpen, setMenuOpen] = useState(false);
  const { cartCount, toggleSidebar } = useCart();
  const { settings } = useSettings();
  const location = useLocation();

  useEffect(() => {
    setMenuOpen(false);
  }, [location.pathname]);

  const whatsappUrl = buildWhatsAppUrl(
    settings.whatsapp,
    "¡Hola Pixel & Plush! Quiero información sobre un peluche."
  );

  return (
    <>
      <div className="arc-hud">
        <div className="arc-hud__inner">
          <Link to="/" className="arc-logo" aria-label="Pixel & Plush — inicio">
            <span className="arc-logo__mark" aria-hidden="true">P</span>
            <span>Pixel &amp; Plush</span>
          </Link>

          <nav
            className={`arc-hud__nav${menuOpen ? " is-open" : ""}`}
            id="arc-main-nav"
            aria-label="Navegación principal"
          >
            {NAV_ITEMS.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `arc-hud__link${isActive ? " is-active" : ""}`
                }
                onClick={() => setMenuOpen(false)}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="arc-hud__actions">
            <Link to="/tienda" className="arc-icon-btn" aria-label="Buscar peluches">
              <PixelIcon name="search" size={18} />
            </Link>
            <button
              type="button"
              className="arc-cart-btn"
              onClick={toggleSidebar}
              aria-label={`Abrir mochila, ${cartCount} artículos`}
            >
              <PixelIcon name="backpack" size={18} />
              <span>Mochila</span>
              {cartCount > 0 && <span className="arc-cart-count">{cartCount}</span>}
            </button>
            <button
              type="button"
              className="arc-hud__toggle"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
              aria-expanded={menuOpen}
              aria-controls="arc-main-nav"
            >
              <PixelIcon name={menuOpen ? "close" : "menu"} size={20} />
            </button>
          </div>
        </div>
      </div>

      <nav className="arc-mobile-nav" aria-label="Navegación móvil">
        <NavLink
          to="/"
          end
          className={({ isActive }) => (isActive ? "is-active" : "")}
        >
          <PixelIcon name="star" size={17} className="arc-mobile-nav__icon" />
          <span>Inicio</span>
        </NavLink>
        <NavLink
          to="/tienda"
          className={({ isActive }) => (isActive ? "is-active" : "")}
        >
          <PixelIcon name="pokeball" size={17} className="arc-mobile-nav__icon" />
          <span>Tienda</span>
        </NavLink>
        <button type="button" onClick={toggleSidebar}>
          <PixelIcon name="backpack" size={17} className="arc-mobile-nav__icon" />
          <span>Mochila{cartCount > 0 ? ` ${cartCount}` : ""}</span>
        </button>
        <a href={whatsappUrl} target="_blank" rel="noreferrer">
          <PixelIcon name="heart" size={17} className="arc-mobile-nav__icon" />
          <span>WhatsApp</span>
        </a>
      </nav>
    </>
  );
}
