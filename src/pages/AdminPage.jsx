import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import "../styles/admin.css";
import { supabase } from "../lib/supabase";
import AdminLogin from "../admin/AdminLogin";
import AdminLayout from "../admin/AdminLayout";
import Dashboard from "../admin/Dashboard";
import Orders from "../admin/Orders";
import Products from "../admin/Products";
import Inventory from "../admin/Inventory";
import POS from "../admin/POS";
import Customers from "../admin/Customers";
import Reports from "../admin/Reports";
import Settings from "../admin/Settings";

const VALID_TABS = [
  "dashboard",
  "orders",
  "pos",
  "products",
  "inventory",
  "customers",
  "reports",
  "settings",
];

export default function AdminPage() {
  const [params, setParams] = useSearchParams();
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

  const loadProfile = async (authUser) => {
    if (!authUser) return null;
    const { data, error } = await supabase
      .from("profiles")
      .select("role, active")
      .eq("id", authUser.id)
      .maybeSingle();
    if (error || !data || data.active === false) return null;
    if (!["admin", "staff"].includes(data.role)) return null;
    return data.role;
  };

  useEffect(() => {
    let mounted = true;
    const boot = async () => {
      const { data } = await supabase.auth.getSession();
      const sessionUser = data.session?.user || null;
      if (!sessionUser) {
        if (mounted) setLoading(false);
        return;
      }
      const profileRole = await loadProfile(sessionUser);
      if (!mounted) return;
      if (!profileRole) {
        await supabase.auth.signOut();
        setLoginError("Tu cuenta no tiene acceso al panel.");
        setLoading(false);
        return;
      }
      setUser(sessionUser);
      setRole(profileRole);
      setLoading(false);
    };
    boot();

    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (!mounted) return;
      if (!session?.user) {
        setUser(null);
        setRole(null);
        return;
      }
      const profileRole = await loadProfile(session.user);
      if (!profileRole) {
        await supabase.auth.signOut();
        setUser(null);
        setRole(null);
        setLoginError("Tu cuenta no tiene acceso al panel.");
        return;
      }
      setUser(session.user);
      setRole(profileRole);
    });

    return () => {
      mounted = false;
      listener?.subscription?.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!user) return;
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
    setUser(data.session.user);
    setRole(profileRole);
    return null;
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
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
        <Helmet>
          <title>Admin | Pixel &amp; Plush</title>
          <meta name="robots" content="noindex, nofollow" />
        </Helmet>
        <AdminLogin onLogin={handleLogin} initialError={loginError} />
      </>
    );
  }

  return (
    <>
      <Helmet>
        <title>Panel | Pixel &amp; Plush</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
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
        {activeTab === "products" && <Products />}
        {activeTab === "inventory" && <Inventory />}
        {activeTab === "customers" && <Customers />}
        {activeTab === "reports" && <Reports />}
        {activeTab === "settings" && <Settings />}
      </AdminLayout>
    </>
  );
}
