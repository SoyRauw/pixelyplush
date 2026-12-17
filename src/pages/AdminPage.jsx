import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import "../styles/admin.css";
import { supabase } from "../lib/supabase";
import Seo from "../components/Seo";
import AdminLogin from "../admin/AdminLogin";
import AdminLayout from "../admin/AdminLayout";
import Dashboard from "../admin/Dashboard";
import Orders from "../admin/Orders";
import Products from "../admin/Products";
import Categories from "../admin/Categories";
import Inventory from "../admin/Inventory";
import POS from "../admin/POS";
import Customers from "../admin/Customers";
import Reports from "../admin/Reports";
import Finance from "../admin/Finance";
import Settings from "../admin/Settings";

const VALID_TABS = [
  "dashboard",
  "orders",
  "pos",
  "products",
  "categories",
  "inventory",
  "customers",
  "reports",
  "finance",
  "settings",
];

export default function AdminPage() {
  const [params, setParams] = useSearchParams();
  const [session, setSession] = useState(null);
  const [user, setUser] = useState(null);
  const [role, setRole] = useState(null);
  const [loading, setLoading] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);
  const [loginError, setLoginError] = useState("");

  const activeTab = VALID_TABS.includes(params.get("tab")) ? params.get("tab") : "dashboard";

  const setTab = (tab) => {
    const next = new URLSearchParams(params);
    next.set("tab", tab);
    setParams(next, { replace: true });
  };

  const loadProfile = useCallback(async (authUser) => {
    if (!authUser) return null;
    const { data, error } = await supabase
      .from("profiles")
      .select("role, active")
      .eq("id", authUser.id)
      .maybeSingle();
    if (error || !data || data.active === false) return null;
    if (!["admin", "staff"].includes(data.role)) return null;
    return data.role;
  }, []);

  // Solo guarda la sesión en el callback. Nada de llamadas a Supabase aquí:
  // eso era lo que liberaba tarde el lock de GoTrue y obligaba a pulsar F5.
  useEffect(() => {
    let mounted = true;
    const timeout = window.setTimeout(() => {
      if (!mounted) return;
      setLoading(false);
      setLoginError("No se pudo cargar el panel. Vuelve a intentar.");
    }, 9000);

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!mounted) return;
        window.clearTimeout(timeout);
        setSession(data.session || null);
        if (!data.session) setLoading(false);
      })
      .catch(() => {
        if (!mounted) return;
        window.clearTimeout(timeout);
        setLoading(false);
        setLoginError("No se pudo comprobar tu sesión. Vuelve a intentar.");
      });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession || null);
      if (!nextSession) {
        setUser(null);
        setRole(null);
      }
    });

    return () => {
      mounted = false;
      window.clearTimeout(timeout);
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user) {
      setUser(null);
      setRole(null);
      return undefined;
    }

    let active = true;
    let attempts = 0;

    const run = async () => {
      const profileRole = await loadProfile(session.user);
      if (!active) return;
      if (profileRole) {
        setUser(session.user);
        setRole(profileRole);
        setLoginError("");
        setLoading(false);
        return;
      }
      if (attempts < 2) {
        attempts += 1;
        window.setTimeout(run, 450);
        return;
      }
      setUser(null);
      setRole(null);
      setLoginError("Tu cuenta no tiene acceso al panel.");
      setLoading(false);
      supabase.auth.signOut().catch(() => {});
    };

    run();
    return () => {
      active = false;
    };
  }, [session, loadProfile]);

  useEffect(() => {
    if (!user) return undefined;
    let mounted = true;
    supabase
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending")
      .then(({ count }) => {
        if (mounted) setPendingCount(count || 0);
      });
    return () => {
      mounted = false;
    };
  }, [user, activeTab]);

  const handleLogin = async (email, password) => {
    setLoginError("");
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      return "Correo o contraseña incorrectos.";
    }
    const profileRole = await loadProfile(data.session.user);
    if (!profileRole) {
      await supabase.auth.signOut();
      return "Tu cuenta no tiene acceso al panel.";
    }
    setLoginError("");
    setSession(data.session);
    setUser(data.session.user);
    setRole(profileRole);
    setLoading(false);
    return null;
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setUser(null);
    setRole(null);
    setTab("dashboard");
  };

  if (loading) {
    return (
      <div className="adm-shell" style={{ display: "grid", placeItems: "center", minHeight: "100vh" }}>
        <div className="adm-skeleton" style={{ width: 260, minHeight: 60 }} />
      </div>
    );
  }

  if (!user) {
    return (
      <>
        <Seo
          title="Admin | Pixel & Plush"
          description="Panel de administración de Pixel & Plush."
          noindex
          canonical={false}
        >
          <link
            href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@400;700;800&display=swap"
            rel="stylesheet"
          />
        </Seo>
        <AdminLogin onLogin={handleLogin} initialError={loginError} />
      </>
    );
  }

  return (
    <>
      <Seo
        title="Panel | Pixel & Plush"
        description="Panel de administración de Pixel & Plush."
        noindex
        canonical={false}
      >
        <link
          href="https://fonts.googleapis.com/css2?family=Baloo+2:wght@400;700;800&display=swap"
          rel="stylesheet"
        />
      </Seo>
      <AdminLayout
        activeTab={activeTab}
        onTab={setTab}
        user={user}
        role={role}
        onLogout={handleLogout}
        pendingCount={pendingCount}
      >
        {activeTab === "dashboard" && <Dashboard onTab={setTab} />}
        {activeTab === "orders" && <Orders />}
        {activeTab === "pos" && <POS />}
        {activeTab === "products" && <Products userId={user.id} />}
        {activeTab === "categories" && <Categories />}
        {activeTab === "inventory" && <Inventory />}
        {activeTab === "customers" && <Customers />}
        {activeTab === "reports" && <Reports />}
        {activeTab === "finance" && <Finance />}
        {activeTab === "settings" && <Settings />}
      </AdminLayout>
    </>
  );
}
