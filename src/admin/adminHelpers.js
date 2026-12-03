import { buildOrderMessage, buildWhatsAppUrl, formatDate, formatMoney } from "../lib/format";
import { formatBs, formatRate } from "../lib/rate";

export const ORDER_STATUS = {
  pending: { label: "Pendiente", className: "adm-badge--amber" },
  confirmed: { label: "Confirmado", className: "adm-badge--blue" },
  shipped: { label: "Enviado", className: "adm-badge--purple" },
  delivered: { label: "Entregado", className: "adm-badge--green" },
  cancelled: { label: "Cancelado", className: "adm-badge--red" },
};

export const PAYMENT_STATUS = {
  pending: { label: "Pago pendiente", className: "adm-badge--amber" },
  paid: { label: "Pagado", className: "adm-badge--green" },
  refunded: { label: "Reembolsado", className: "adm-badge--red" },
};

export const orderStatus = (status) => ORDER_STATUS[status] || { label: status, className: "" };
export const paymentStatus = (status) => PAYMENT_STATUS[status] || { label: status, className: "" };

export function orderWhatsAppUrl(order, settings) {
  return buildWhatsAppUrl(
    settings?.whatsapp,
    buildOrderMessage(settings, {
      code: order.code,
      total: order.total,
      subtotal: order.subtotal,
      total_bs: order.total_bs,
      exchange_rate: order.exchange_rate,
      items: order.order_items || order.items || [],
    })
  );
}

export function printOrderReceipt(order, settings) {
  const items = order.order_items || order.items || [];
  const payments = order.payments || order.order_payments || [];
  const paymentLabels = {
    cash_usd: "Efectivo USD",
    cash_bs: "Efectivo Bs",
    pago_movil: "Pago Móvil",
    zelle: "Zelle",
    binance: "Binance",
    credit: "Crédito en tienda",
    multiple: "Pago mixto",
  };
  const rows = items
    .map(
      (item) => `
        <tr>
          <td>${item.quantity}x ${item.name}</td>
          <td style="text-align:right">${formatMoney(item.line_total)}</td>
        </tr>`
    )
    .join("");
  const paymentRows = payments
    .map(
      (payment) => `
        <tr>
          <td>${paymentLabels[payment.method] || payment.method}${payment.reference ? ` · ${payment.reference}` : ""}</td>
          <td style="text-align:right">${formatMoney(payment.amount_usd)}</td>
        </tr>`
    )
    .join("");
  const html = `<!doctype html>
  <html>
  <head>
    <meta charset="utf-8" />
    <title>Recibo ${order.code}</title>
    <style>
      * { box-sizing: border-box; }
      body { font-family: Arial, sans-serif; color: #24163d; margin: 0; padding: 24px; font-size: 13px; }
      .box { max-width: 420px; margin: 0 auto; border: 2px solid #24163d; padding: 20px; }
      h1 { font-size: 18px; margin: 0 0 2px; }
      .muted { color: #6b5a83; }
      .code { font-size: 22px; font-weight: 700; letter-spacing: 1px; margin: 14px 0; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      td { padding: 6px 0; border-bottom: 1px dashed #d8cce9; vertical-align: top; }
      .total { display: flex; justify-content: space-between; margin-top: 14px; font-size: 16px; font-weight: 700; }
      .foot { margin-top: 18px; font-size: 11px; color: #6b5a83; text-align: center; }
    </style>
  </head>
  <body>
    <div class="box">
      <h1>${settings?.store_name || "Pixel & Plush"}</h1>
      <div class="muted">Recibo de pedido</div>
      <div class="code">${order.code}</div>
      <div><strong>Cliente:</strong> ${order.customer_name || "—"}</div>
      <div><strong>Teléfono:</strong> ${order.customer_phone || "—"}</div>
      <div><strong>Fecha:</strong> ${formatDate(order.created_at)}</div>
      <div><strong>Estado:</strong> ${orderStatus(order.status).label} · ${paymentStatus(order.payment_status).label}</div>
      <table>${rows}</table>
      ${paymentRows ? `<div class="muted" style="margin-top:12px;font-size:11px">Pagos</div><table>${paymentRows}</table>` : ""}
      <div class="total"><span>Total</span><span>${formatMoney(order.total)}</span></div>
      ${order.total_bs ? `<div class="total" style="font-size:13px;color:#6b5a83"><span>Total en Bs</span><span>${formatBs(order.total_bs)}</span></div>` : ""}
      ${Number(order.change_usd) > 0 ? `<div class="muted" style="text-align:right;font-size:11px">Vuelto: ${Number(order.change_credit) > 0 ? `${formatMoney(order.change_credit)} a crédito` : formatBs(order.change_bs || 0)}</div>` : ""}
      ${order.exchange_rate ? `<div class="muted" style="font-size:11px;text-align:right">Tasa euro: ${formatRate(order.exchange_rate)} Bs/$</div>` : ""}
      <div class="foot">
        ${settings?.whatsapp ? `WhatsApp: ${settings.whatsapp} · ` : ""}${settings?.instagram ? `@${settings.instagram}` : ""}<br />
        Gracias por tu compra.
      </div>
    </div>
    <script>window.onload = () => { window.print(); };</script>
  </body>
  </html>`;
  const win = window.open("", "_blank", "width=520,height=700");
  if (!win) return;
  win.document.open();
  win.document.write(html);
  win.document.close();
}

export function downloadCsv(filename, rows) {
  if (!rows?.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (value) => {
    const text = value == null ? "" : String(value);
    return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const csv = [
    headers.join(","),
    ...rows.map((row) => headers.map((key) => escape(row[key])).join(",")),
  ].join("\n");
  const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function csvDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}
