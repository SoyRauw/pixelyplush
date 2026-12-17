import { Outlet } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import CartSidebar from "../components/CartSidebar";
import Analytics from "../components/Analytics";

export default function PublicLayout() {
  return (
    <>
      <Analytics />
      <Header />
      <CartSidebar />
      <Outlet />
      <Footer />
    </>
  );
}
