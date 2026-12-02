import { Outlet } from "react-router-dom";
import Header from "../components/Header";
import Footer from "../components/Footer";
import CartSidebar from "../components/CartSidebar";

export default function PublicLayout() {
  return (
    <>
      <Header />
      <CartSidebar />
      <Outlet />
      <Footer />
    </>
  );
}
