import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BarChart3,
  Bell,
  Boxes,
  ExternalLink,
  FolderTree,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Settings,
  ShoppingBag,
  Store,
  Users,
  Wallet,
  X,
} from "lucide-react";

const GROUPS = [
  {
    label: "Principal",
    items: [
      { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
      { id: "orders", label: "Pedidos", icon: ShoppingBag },
      { id: "pos", label: "Venta rápida", icon: Store },
    ],
  },
  {
    label: "Catálogo",
    items: [
      { id: "products", label: "Productos", icon: Package, adminOnly: true },
      { id: "categories", label: "Categorías", icon: FolderTree, adminOnly: true },
      { id: "inventory", label: "Inventario", icon: Boxes },
    ],
  },
  {
    label: "Personas",
    items: [{ id: "customers", label: "Clientes", icon: Users }],
  },
  {
    label: "Análisis",
    items: [
      { id: "reports", label: "Reportes", icon: BarChart3, adminOnly: true },
      { id: "finance", label: "Finanzas", icon: Wallet, adminOnly: true },
    ],
  },
  {
    label: "Sistema",
    items: [{ id: "settings", label: "Ajustes", icon: Settings, adminOnly: true }],
  },
];

const TITLES = {
  dashboard: ["Dashboard", "Resumen de la tienda, ventas y stock"],
  orders: ["Pedidos", "Gestiona pagos, envíos y cancelaciones"],
  pos: ["Venta rápida", "Registra ventas presenciales y descuenta stock"],
  products: ["Productos", "Crea, edita y publica tu catálogo"],
  categories: ["Categorías", "Peluches, bolsos y coleccionables"],
  inventory: ["Inventario", "Ajusta stock y revisa movimientos"],
  customers: ["Clientes", "Contactos, compras e historial"],
  reports: ["Reportes", "Ventas, productos y métodos de pago"],
  finance: ["Finanzas", "Ingresos, costos, gastos y ganancia real"],
  settings: ["Ajustes", "WhatsApp, envíos, pagos y SEO"],
};

export default function AdminLayout({ activeTab, onTab, user, role, onLogout, pendingCount = 0, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [title, subtitle] = TITLES[activeTab] || TITLES.dashboard;

  const changeTab = (id) => {
    onTab(id);
    setMenuOpen(false);
  };

  return (
    <div className="adm-shell">
      {menuOpen && (
        <div className="adm-mobile-overlay" onClick={() => setMenuOpen(false)} aria-hidden="true" />
      )}

      <aside className={`adm-sidebar${menuOpen ? " is-open" : ""}`}>
        <div className="adm-brand">
          <span className="adm-brand__mark">P</span>
          <span className="adm-brand__text">
            Pixel &amp; Plush
            <small>Panel de control</small>
          </span>
        </div>

        <nav className="adm-nav" aria-label="Navegación del panel">
          {GROUPS.map((group) => (
            <div className="adm-nav__group" key={group.label}>
              <span className="adm-nav__label">{group.label}</span>
              {group.items.filter((item) => !item.adminOnly || role === "admin").map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    type="button"
                    key={item.id}
                    className={`adm-nav__item${activeTab === item.id ? " is-active" : ""}`}
                    onClick={() => changeTab(item.id)}
                  >
                    <Icon size={16} />
                    <span>{item.label}</span>
                    {item.id === "orders" && pendingCount > 0 && (
                      <span className="adm-badge adm-badge--amber" style={{ marginLeft: "auto" }}>
                        {pendingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="adm-sidebar__foot">
          <div className="adm-sidebar__user">
            <strong>{user?.email || "Administrador"}</strong>
            <span>{role === "admin" ? "Administrador" : "Staff"}</span>
          </div>
          <button
            type="button"
            className="adm-sidebar__logout"
            onClick={onLogout}
            title="Cerrar sesión"
            aria-label="Cerrar sesión"
          >
            <LogOut size={16} />
          </button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <div className="adm-topbar__left">
            <button
              type="button"
              className="adm-mobile-toggle"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
            >
              {menuOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
            <div>
              <div className="adm-topbar__title">{title}</div>
              <div className="adm-topbar__subtitle">{subtitle}</div>
            </div>
          </div>
          <div className="adm-topbar__actions">
            <Link to="/" target="_blank" rel="noreferrer" className="adm-btn adm-btn--ghost adm-btn--sm">
              <ExternalLink size={13} /> Ver tienda
            </Link>
            <button
              type="button"
              className="adm-icon-btn"
              title="Pedidos pendientes"
              onClick={() => changeTab("orders")}
              aria-label={`Pedidos pendientes: ${pendingCount}`}
              style={{ position: "relative" }}
            >
              <Bell size={15} />
              {pendingCount > 0 && (
                <span
                  style={{
                    position: "absolute",
                    width: 7,
                    height: 7,
                    background: "#ff5470",
                    borderRadius: 99,
                    transform: "translate(9px,-9px)",
                  }}
                />
              )}
            </button>
          </div>
        </header>

        <div className="adm-content">{children}</div>
      </div>
    </div>
  );
}
