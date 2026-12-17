import { useEffect } from "react";
import { useLocation } from "react-router-dom";
import { initAnalytics, trackEvent, trackPageView } from "../lib/analytics";

export default function Analytics() {
  const location = useLocation();

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      trackPageView({
        pathname: location.pathname,
        search: location.search,
        title: document.title,
      });
    }, 0);
    return () => window.clearTimeout(timer);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleClick = (event) => {
      const anchor = event.target?.closest?.("a[href]");
      if (!anchor) return;
      const href = anchor.getAttribute("href") || "";
      if (!/wa\.me|api\.whatsapp\.com|whatsapp\.com\/send/i.test(href)) return;
      trackEvent("whatsapp_click", {
        link_url: href,
        link_text: (
          anchor.innerText ||
          anchor.getAttribute("aria-label") ||
          "WhatsApp"
        )
          .trim()
          .slice(0, 80),
        page_path: `${window.location.pathname}${window.location.search}`,
      });
    };
    document.addEventListener("click", handleClick, true);
    return () => document.removeEventListener("click", handleClick, true);
  }, []);

  return null;
}
