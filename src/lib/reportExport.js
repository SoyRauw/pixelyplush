import { formatDate, formatMoney } from "./format";

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function safeName(value) {
  return String(value || "reporte").replace(/[^a-z0-9_-]/gi, "_").toLowerCase();
}

export async function exportSalesExcel({ orders, items, categories, summary, filename }) {
  const module = await import("exceljs");
  const ExcelJS = module.default || module;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Pixel & Plush";
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet("Resumen");
  summarySheet.columns = [
    { header: "Métrica", key: "metric", width: 30 },
    { header: "Valor", key: "value", width: 24 },
  ];
  summarySheet.addRows([
    { metric: "Ingresos", value: Number(summary.revenue).toFixed(2) },
    { metric: "Pedidos", value: summary.orders },
    { metric: "Unidades", value: summary.units },
    { metric: "Ticket promedio", value: Number(summary.average).toFixed(2) },
    { metric: "Desde", value: summary.startDate },
    { metric: "Hasta", value: summary.endDate },
  ]);
  summarySheet.getRow(1).font = { bold: true };

  const ordersSheet = workbook.addWorksheet("Ventas");
  ordersSheet.columns = [
    { header: "Código", key: "code", width: 22 },
    { header: "Fecha", key: "date", width: 20 },
    { header: "Cliente", key: "customer", width: 28 },
    { header: "Teléfono", key: "phone", width: 18 },
    { header: "Total USD", key: "total", width: 14 },
    { header: "Pago", key: "payment", width: 18 },
    { header: "Estado", key: "status", width: 16 },
    { header: "Origen", key: "source", width: 12 },
  ];
  ordersSheet.addRows(orders);
  ordersSheet.getRow(1).font = { bold: true };

  const itemsSheet = workbook.addWorksheet("Productos");
  itemsSheet.columns = [
    { header: "Pedido", key: "order", width: 22 },
    { header: "Fecha", key: "date", width: 20 },
    { header: "Cliente", key: "customer", width: 28 },
    { header: "Producto", key: "product", width: 28 },
    { header: "Categoría", key: "category", width: 18 },
    { header: "Cantidad", key: "quantity", width: 10 },
    { header: "Total USD", key: "total", width: 14 },
  ];
  itemsSheet.addRows(items);
  itemsSheet.getRow(1).font = { bold: true };

  const categoriesSheet = workbook.addWorksheet("Categorías");
  categoriesSheet.columns = [
    { header: "Categoría", key: "category", width: 24 },
    { header: "Unidades", key: "quantity", width: 12 },
    { header: "Total USD", key: "total", width: 14 },
  ];
  categoriesSheet.addRows(categories);
  categoriesSheet.getRow(1).font = { bold: true };

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }),
    `${safeName(filename)}.xlsx`
  );
}

export async function exportSalesPdf({ categories, top, summary, filename }) {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF();

  doc.setFontSize(16);
  doc.text("Pixel & Plush", 14, 18);
  doc.setFontSize(10);
  doc.text("Reporte de ventas", 14, 25);
  doc.text(`Desde ${summary.startDate} hasta ${summary.endDate}`, 14, 31);

  autoTable(doc, {
    startY: 38,
    head: [["Métrica", "Valor"]],
    body: [
      ["Ingresos", formatMoney(summary.revenue)],
      ["Pedidos", String(summary.orders)],
      ["Unidades", String(summary.units)],
      ["Ticket promedio", formatMoney(summary.average)],
    ],
    styles: { fontSize: 9 },
  });

  autoTable(doc, {
    startY: doc.lastAutoTable.finalY + 8,
    head: [["Categoría", "Unidades", "Total"]],
    body: categories.map((row) => [row.category, String(row.quantity), formatMoney(row.total)]),
    styles: { fontSize: 9 },
  });

  if (top.length > 0) {
    autoTable(doc, {
      startY: doc.lastAutoTable.finalY + 8,
      head: [["Producto", "Unidades", "Total"]],
      body: top.map((row) => [row.name, String(row.quantity), formatMoney(row.total)]),
      styles: { fontSize: 9 },
    });
  }

  doc.save(`${safeName(filename)}.pdf`);
}

export function flattenReportItems(orders) {
  return orders.flatMap((order) =>
    (order.order_items || []).map((item) => ({
      order: order.code,
      date: formatDate(order.created_at),
      customer: order.customer_name,
      product: item.name,
      category: item.category_name || "Sin categoría",
      quantity: item.quantity,
      total: Number(item.line_total || 0).toFixed(2),
    }))
  );
}
