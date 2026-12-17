import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useSettings } from "../context/SettingsContext";
import { RefTag } from "../components/PriceBs";
import Seo from "../components/Seo";
import { trackEvent } from "../lib/analytics";
import { buildOrderMessage, buildWhatsAppUrl, formatDate, formatMoney } from "../lib/format";
import { formatBs, formatRate } from "../lib/rate";

const STATUS_LABELS = {
  pending: "Pendiente",
  confirmed: "Confirmado",
  shipped: "Enviado",
  delivered: "Entregado",
  cancelled: "Cancelado",
};

const PAYMENT_LABELS = {
  pending: "Pago pendiente",
  paid: "Pagado",
  refunded: "Reembolsado",
};

export default function OrderConfirmationPage() {
  const { code } = useParams();
  const { settings } = useSettings();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = `Pedido ${code} | Pixel & Plush`;
  }, [code]);

  useEffect(() => {
    let mounted = true;
    supabase
      .rpc("get_order_status", { p_code: code })
      .then(({ data, error: rpcError }) => {
        if (!mounted) return;
        if (rpcError) setError("No pudimos consultar tu pedido.");
        else if (!data) setError("No encontramos ese código de pedido.");
        else setOrder(data);
      })
      .catch(() => {
        if (mounted) setError("No pudimos consultar tu pedido.");
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [code]);

  useEffect(() => {
    if (!order?.code) return;
    const storageKey = `pp_purchase_${order.code}`;
    try {
      if (window.sessionStorage.getItem(storageKey)) return;
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // Si el navegador bloquea storage, se envía el evento igual.
    }
    trackEvent("purchase", {
      transaction_id: order.code,
      currency: "USD",
      value: Number(order.total) || 0,
      items: (order.items || []).map((item) => {
        const quantity = Number(item.quantity) || 1;
        return {
          item_name: item.name,
          quantity,
          price:
            Number(item.unit_price ?? 0) ||
            (Number(item.line_total) || 0) / quantity,
        };
      }),
    });
  }, [order]);

  const whatsappUrl = order
    ? buildWhatsAppUrl(settings.whatsapp, buildOrderMessage(settings, order))
    : "#";

  return (
    <div className="arc-app">
      <Seo
        title={`Pedido ${code} | Pixel & Plush`}
        description="Consulta el estado de tu pedido en Pixel & Plush y continúa la confirmación por WhatsApp."
        path={`/pedido/${code}`}
        noindex
        canonical={false}
      />

      <main className="arc-main">
        <div className="arc-container arc-confirm">
          {loading ? (
            <div className="arc-skeleton" style={{ minHeight: 360 }} />
          ) : error ? (
            <div className="arc-empty">
              <div className="arc-empty__icon" aria-hidden="true">▣</div>
              <h3>Pedido no encontrado</h3>
              <p>{error}</p>
              <div className="arc-btn-row" style={{ justifyContent: "center" }}>
                <Link to="/tienda" className="arc-btn arc-btn--sm">Volver a la tienda</Link>
                <a
                  href={buildWhatsAppUrl(settings.whatsapp, "¡Hola Pixel & Plush! Necesito ayuda con mi pedido.")}
                  target="_blank"
                  rel="noreferrer"
                  className="arc-btn arc-btn--whatsapp arc-btn--sm"
                >
                  WhatsApp
                </a>
              </div>
            </div>
          ) : (
            <div className="arc-confirm__panel">
              <div className="arc-eyebrow" style={{ justifyContent: "center" }}>
                ▶ Partida guardada
              </div>
              <h1 className="arc-title">Pedido registrado</h1>
              <div className="arc-confirm__code">{order.code}</div>
              <div className="arc-confirm__status">
                <span className="arc-badge arc-badge--coin">
                  {STATUS_LABELS[order.status] || order.status}
                </span>
                <span className="arc-badge">
                  {PAYMENT_LABELS[order.payment_status] || order.payment_status}
                </span>
                <span className="arc-badge">{formatDate(order.created_at)}</span>
              </div>
              <p className="arc-muted">
                Guarda este código. Te escribiremos para confirmar pago y envío.
              </p>

              <div className="arc-confirm__items">
                {(order.items || []).map((item) => (
                  <div className="arc-confirm__item" key={`${item.name}-${item.quantity}`}>
                    <span>{item.quantity}x {item.name}</span>
                    <strong>{formatMoney(item.line_total)}</strong>
                  </div>
                ))}
                <div className="arc-summary__row">
                  <span>Subtotal</span>
                  <strong>{formatMoney(order.subtotal)}</strong>
                </div>
                <div className="arc-summary__row">
                  <span>Envío</span>
                  <strong>{Number(order.shipping_cost) > 0 ? formatMoney(order.shipping_cost) : "Por confirmar"}</strong>
                </div>
                {Number(order.discount) > 0 && (
                  <div className="arc-summary__row">
                    <span>Descuento</span>
                    <strong>−{formatMoney(order.discount)}</strong>
                  </div>
                )}
                <div className="arc-summary__total">
                  <span>Total</span>
                  <strong>
                    {formatMoney(order.total)}
                    <RefTag />
                    {order.total_bs ? (
                      <small>{formatBs(order.total_bs)}</small>
                    ) : null}
                  </strong>
                </div>
                {order.total_bs && order.exchange_rate ? (
                  <p className="arc-summary__rate">
                    Tasa euro aplicada: {formatRate(order.exchange_rate)} Bs/$
                  </p>
                ) : null}
              </div>

              <div className="arc-btn-row" style={{ justifyContent: "center" }}>
                <a href={whatsappUrl} target="_blank" rel="noreferrer" className="arc-btn arc-btn--whatsapp">
                  ¿Continuar? ▶ WhatsApp
                </a>
                <Link to="/tienda" className="arc-btn arc-btn--ghost">
                  Seguir coleccionando
                </Link>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
