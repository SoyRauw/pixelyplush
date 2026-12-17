import { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import ScrollToTop from "./components/ScrollToTop";
import PublicLayout from "./layouts/PublicLayout";
import { SettingsProvider } from "./context/SettingsContext";
import { RateProvider } from "./context/RateContext";
import { CategoriesProvider } from "./context/CategoriesContext";
import { SoundProvider } from "./context/SoundContext";
import HomePage from "./pages/HomePage";
import TiendaPage from "./pages/TiendaPage";
import CategoryPage from "./pages/CategoryPage";
import ProductPage from "./pages/ProductPage";
import GuidesPage from "./pages/GuidesPage";
import GuidePage from "./pages/GuidePage";
import CheckoutPage from "./pages/CheckoutPage";
import OrderConfirmationPage from "./pages/OrderConfirmationPage";
import ShippingPage from "./pages/ShippingPage";
import AboutPage from "./pages/AboutPage";
import ContactPage from "./pages/ContactPage";
import FAQPage from "./pages/FAQPage";
import LegalPage from "./pages/LegalPage";
import NotFoundPage from "./pages/NotFoundPage";

const AdminPage = lazy(() => import("./pages/AdminPage"));

function App() {
  useEffect(() => {
    const boot = document.getElementById("boot-screen");
    if (!boot) return undefined;
    let hideTimer;
    const removeTimer = window.setTimeout(() => {
      boot.classList.add("is-hidden");
      hideTimer = window.setTimeout(() => boot.remove(), 450);
    }, 280);
    return () => {
      window.clearTimeout(removeTimer);
      window.clearTimeout(hideTimer);
    };
  }, []);

  return (
    <SettingsProvider>
      <RateProvider>
        <BrowserRouter>
          <SoundProvider>
            <CategoriesProvider>
              <ScrollToTop />
              <Routes>
                <Route element={<PublicLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/tienda" element={<TiendaPage />} />
                  <Route path="/categoria/:slug" element={<CategoryPage />} />
                  <Route path="/producto/:slug" element={<ProductPage />} />
                  <Route path="/guias" element={<GuidesPage />} />
                  <Route path="/guias/:slug" element={<GuidePage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/pedido/:code" element={<OrderConfirmationPage />} />
                  <Route path="/envios" element={<ShippingPage />} />
                  <Route path="/nosotros" element={<AboutPage />} />
                  <Route path="/contacto" element={<ContactPage />} />
                  <Route path="/faq" element={<FAQPage />} />
                  <Route path="/privacidad" element={<LegalPage type="privacy" />} />
                  <Route path="/terminos" element={<LegalPage type="terms" />} />
                  <Route path="/devoluciones" element={<LegalPage type="returns" />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Route>
                <Route
                  path="/admin"
                  element={
                    <Suspense
                      fallback={
                        <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", background: "#f7f2fb", color: "#24163d", fontFamily: "DM Sans, sans-serif" }}>
                          Cargando panel...
                        </div>
                      }
                    >
                      <AdminPage />
                    </Suspense>
                  }
                />
              </Routes>
            </CategoriesProvider>
          </SoundProvider>
        </BrowserRouter>
      </RateProvider>
    </SettingsProvider>
  );
}

export default App;
