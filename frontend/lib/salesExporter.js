import XLSX from 'xlsx-js-style';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
  ShadingType,
  VerticalAlign,
  PageOrientation,
  Footer,
  PageNumber
} from 'docx';

// ============================================================================
// LARO SPORTS™ MONOCHROME THEME TOKENS (BLACK & WHITE SYSTEM PALETTE)
// ============================================================================
const BW = {
  black: '09090B',
  charcoal: '18181B',
  darkText: '27272A',
  mutedText: '71717A',
  border: 'D4D4D8',
  softBg: 'F4F4F5',
  white: 'FFFFFF',
  rgbBlack: [9, 9, 11],
  rgbCharcoal: [24, 24, 27],
  rgbDarkText: [39, 39, 42],
  rgbMuted: [113, 113, 122],
  rgbBorder: [212, 212, 216],
  rgbSoftBg: [244, 244, 245],
  rgbWhite: [255, 255, 255]
};

const formatPhp = (val) => {
  const num = typeof val === 'number' ? val : parseFloat(val) || 0;
  return new Intl.NumberFormat('en-PH', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  }).format(num);
};

const formatDate = (dateStr) => {
  if (!dateStr) return 'N/A';
  try {
    const raw = String(dateStr).trim();
    const normalized =
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(raw) ? `${raw.replace(' ', 'T')}Z` : raw;
    const d = new Date(normalized);
    return isNaN(d.getTime())
      ? raw
      : d.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        });
  } catch {
    return String(dateStr);
  }
};

const getReportStamp = () => {
  const now = new Date();
  const ymd = now.toISOString().slice(0, 10);
  const compact = ymd.replace(/-/g, '');
  return {
    today: ymd,
    reportId: `LS-RPT-${compact}`,
    generatedAt: now.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  };
};

const triggerDownload = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 2500);
};

const normalizeOrder = (o) => ({
  id: o.id,
  orderNumber: o.order_number || o.orderNumber || `ORD-${o.id}`,
  createdAt: o.created_at || o.createdAt,
  customerName: o.customer_name || o.customerName || 'N/A',
  customerEmail: o.customer_email || o.customerEmail || 'N/A',
  customerPhone: o.customer_phone || o.customerPhone || 'N/A',
  shippingAddress: o.shipping_address || o.shippingAddress || 'N/A',
  city: o.city || 'N/A',
  province: o.province || 'N/A',
  postalCode: o.postal_code || o.postalCode || 'N/A',
  paymentMethod: o.payment_method || o.paymentMethod || 'COD',
  status: o.status || 'Pending',
  totalAmount: Number(o.total_amount || o.totalAmount || 0),
  items: Array.isArray(o.items) ? o.items : []
});

const formatItemsSummary = (items, separator = '; ') => {
  if (!Array.isArray(items) || items.length === 0) return 'N/A';
  return items
    .map((it) => {
      const title = it.product_title || it.title || 'Item';
      const size = it.variant_title || it.size || 'Default';
      const qty = Number(it.quantity) || 1;
      return `${title} (${size} x${qty})`;
    })
    .join(separator);
};

const computeAnalytics = (orders, fallbackMetrics = {}) => {
  const valid = orders.filter((o) => String(o.status).toLowerCase() !== 'cancelled');
  const totalSales = valid.reduce((sum, o) => sum + o.totalAmount, 0);
  const aov = valid.length > 0 ? totalSales / valid.length : 0;
  const completedCount = orders.filter((o) => String(o.status).toLowerCase() === 'delivered').length;
  const pendingCount = orders.filter((o) =>
    ['pending', 'processing'].includes(String(o.status).toLowerCase())
  ).length;
  const shippedCount = orders.filter((o) => String(o.status).toLowerCase() === 'shipped').length;
  const cancelledCount = orders.filter((o) => String(o.status).toLowerCase() === 'cancelled').length;
  const totalUnits = orders.reduce(
    (sum, o) => sum + o.items.reduce((s, it) => s + (Number(it.quantity) || 1), 0),
    0
  );
  const fulfillmentRate = valid.length > 0 ? Math.round((completedCount / valid.length) * 100) : 0;

  const paymentMap = new Map();
  const statusMap = new Map();
  orders.forEach((o) => {
    const pm = String(o.paymentMethod || 'COD').toUpperCase();
    const st = String(o.status || 'Pending').toUpperCase();
    const isCancelled = st === 'CANCELLED';

    const pmEntry = paymentMap.get(pm) || { label: pm, count: 0, revenue: 0 };
    pmEntry.count += 1;
    if (!isCancelled) pmEntry.revenue += o.totalAmount;
    paymentMap.set(pm, pmEntry);

    const stEntry = statusMap.get(st) || { label: st, count: 0, revenue: 0 };
    stEntry.count += 1;
    stEntry.revenue += o.totalAmount;
    statusMap.set(st, stEntry);
  });

  return {
    totalSales: orders.length > 0 ? totalSales : fallbackMetrics.totalSales || 0,
    aov: orders.length > 0 ? aov : fallbackMetrics.aov || 0,
    completedCount: orders.length > 0 ? completedCount : fallbackMetrics.completedCount || 0,
    pendingCount,
    shippedCount,
    cancelledCount,
    totalUnits,
    fulfillmentRate,
    paymentBreakdown: Array.from(paymentMap.values()).sort((a, b) => b.revenue - a.revenue),
    statusBreakdown: Array.from(statusMap.values()).sort((a, b) => b.count - a.count)
  };
};

// ============================================================================
// 1. EXPORT TO EXCEL (.xlsx) — EXECUTIVE MONOCHROME BLACK & WHITE WORKBOOK
// ============================================================================
const xlsBorder = (color = BW.border, style = 'thin') => ({
  top: { style, color: { rgb: color } },
  bottom: { style, color: { rgb: color } },
  left: { style, color: { rgb: color } },
  right: { style, color: { rgb: color } }
});

const applyCellStyle = (ws, r, c, style) => {
  const addr = XLSX.utils.encode_cell({ r, c });
  if (!ws[addr]) ws[addr] = { t: 's', v: '' };
  ws[addr].s = style;
};

export const exportSalesReportXLSX = (rawOrders = [], fallbackMetrics = {}) => {
  const orders = rawOrders.map(normalizeOrder);
  const metrics = computeAnalytics(orders, fallbackMetrics);
  const stamp = getReportStamp();
  const filename = `LARO_SPORTS_Sales_Report_${stamp.today}.xlsx`;

  const colCount = 14;
  const rows = [];

  // Rows 0..2: Pure Black Brand Masthead
  rows.push(['LARO SPORTS™', ...Array(colCount - 1).fill('')]);
  rows.push([
    'OFFICIAL SALES & REVENUE REPORT  •  PAIN STAIN 2025 COLLECTION',
    ...Array(colCount - 1).fill('')
  ]);
  rows.push([
    `Report ID: ${stamp.reportId}   |   Generated: ${stamp.generatedAt}   |   Confidential Store Analytics`,
    ...Array(colCount - 1).fill('')
  ]);
  rows.push(Array(colCount).fill('')); // Row 3 spacer

  // Rows 4..5: 4 Monochrome Executive KPI Cards (merged across columns)
  rows.push([
    'GROSS REVENUE (NET)', '', '', '',
    'TOTAL ORDERS', '', '',
    'AVERAGE ORDER VALUE', '', '',
    'FULFILLMENT & VOLUME', '', '', ''
  ]);
  rows.push([
    `PHP ${formatPhp(metrics.totalSales)}`, '', '', '',
    `${orders.length} Orders (${metrics.pendingCount} Active)`, '', '',
    `PHP ${formatPhp(metrics.aov)}`, '', '',
    `${metrics.completedCount} Delivered • ${metrics.totalUnits} Units`, '', '', ''
  ]);
  rows.push(Array(colCount).fill('')); // Row 6 spacer

  // Row 7: Table Section Banner
  rows.push(['01  /  ORDER TRANSACTIONS LEDGER', ...Array(colCount - 1).fill('')]);

  // Row 8: Column Headers
  const headers = [
    'ORDER #',
    'DATE & TIME',
    'CUSTOMER NAME',
    'EMAIL ADDRESS',
    'PHONE',
    'DELIVERY ADDRESS',
    'CITY',
    'PROVINCE',
    'POSTAL',
    'ITEMS & SIZES',
    'UNITS',
    'PAYMENT',
    'STATUS',
    'TOTAL (PHP)'
  ];
  rows.push(headers);

  // Data rows starting at row 9
  const dataStartRow = rows.length;
  if (orders.length === 0) {
    rows.push([
      '—',
      '—',
      'No orders recorded for the selected scope/filter.',
      '—',
      '—',
      '—',
      '—',
      '—',
      '—',
      '—',
      0,
      '—',
      '—',
      0
    ]);
  } else {
    orders.forEach((o) => {
      const units = o.items.reduce((sum, it) => sum + (Number(it.quantity) || 1), 0);
      rows.push([
        o.orderNumber,
        formatDate(o.createdAt),
        o.customerName,
        o.customerEmail,
        o.customerPhone,
        o.shippingAddress,
        o.city,
        o.province,
        o.postalCode,
        formatItemsSummary(o.items, '; '),
        units,
        String(o.paymentMethod).toUpperCase(),
        String(o.status).toUpperCase(),
        o.totalAmount
      ]);
    });
  }
  const dataEndRow = rows.length - 1;

  // Grand Total Row
  const totalRowIdx = rows.length;
  rows.push([
    `GRAND TOTAL (${orders.length} ${orders.length === 1 ? 'ORDER' : 'ORDERS'})`,
    '', '', '', '', '', '', '', '',
    'TOTAL UNITS / NET REVENUE',
    metrics.totalUnits,
    'PHP',
    `${metrics.fulfillmentRate}% DELIVERED`,
    metrics.totalSales
  ]);

  // Footer Row
  rows.push(Array(colCount).fill(''));
  const brandFootRow = rows.length;
  rows.push([
    'LARO SPORTS™  •  STREET CULTURE & NIGHT HUSTLE  •  WE ONLY COME OUT AT NIGHT  •  https://larosports.vercel.app',
    ...Array(colCount - 1).fill('')
  ]);

  const ws = XLSX.utils.aoa_to_sheet(rows);

  // Merges
  ws['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: colCount - 1 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: colCount - 1 } },
    { s: { r: 2, c: 0 }, e: { r: 2, c: colCount - 1 } },
    // KPI headers & values
    { s: { r: 4, c: 0 }, e: { r: 4, c: 3 } },
    { s: { r: 5, c: 0 }, e: { r: 5, c: 3 } },
    { s: { r: 4, c: 4 }, e: { r: 4, c: 6 } },
    { s: { r: 5, c: 4 }, e: { r: 5, c: 6 } },
    { s: { r: 4, c: 7 }, e: { r: 4, c: 9 } },
    { s: { r: 5, c: 7 }, e: { r: 5, c: 9 } },
    { s: { r: 4, c: 10 }, e: { r: 4, c: 13 } },
    { s: { r: 5, c: 10 }, e: { r: 5, c: 13 } },
    // Section banner
    { s: { r: 7, c: 0 }, e: { r: 7, c: colCount - 1 } },
    // Grand total left label
    { s: { r: totalRowIdx, c: 0 }, e: { r: totalRowIdx, c: 8 } },
    // Brand footer
    { s: { r: brandFootRow, c: 0 }, e: { r: brandFootRow, c: colCount - 1 } }
  ];

  // Style Masthead Rows 0..2
  for (let c = 0; c < colCount; c++) {
    applyCellStyle(ws, 0, c, {
      font: { name: 'Calibri', sz: 18, bold: true, color: { rgb: BW.white } },
      fill: { fgColor: { rgb: BW.black } },
      alignment: { horizontal: 'left', vertical: 'center' }
    });
    applyCellStyle(ws, 1, c, {
      font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: 'D4D4D8' } },
      fill: { fgColor: { rgb: BW.black } },
      alignment: { horizontal: 'left', vertical: 'center' }
    });
    applyCellStyle(ws, 2, c, {
      font: { name: 'Calibri', sz: 9, italic: true, color: { rgb: 'A1A1AA' } },
      fill: { fgColor: { rgb: BW.charcoal } },
      alignment: { horizontal: 'left', vertical: 'center' },
      border: { bottom: { style: 'medium', color: { rgb: BW.black } } }
    });
  }

  // Style KPI Cards Rows 4..5
  for (let c = 0; c < colCount; c++) {
    applyCellStyle(ws, 4, c, {
      font: { name: 'Calibri', sz: 9, bold: true, color: { rgb: BW.white } },
      fill: { fgColor: { rgb: BW.charcoal } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: xlsBorder(BW.black, 'thin')
    });
    applyCellStyle(ws, 5, c, {
      font: { name: 'Calibri', sz: 13, bold: true, color: { rgb: BW.black } },
      fill: { fgColor: { rgb: BW.softBg } },
      alignment: { horizontal: 'center', vertical: 'center' },
      border: xlsBorder(BW.black, 'thin')
    });
  }

  // Style Section Title Row 7
  for (let c = 0; c < colCount; c++) {
    applyCellStyle(ws, 7, c, {
      font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: BW.black } },
      fill: { fgColor: { rgb: BW.white } },
      alignment: { horizontal: 'left', vertical: 'center' },
      border: { bottom: { style: 'medium', color: { rgb: BW.black } } }
    });
  }

  // Style Table Header Row 8
  for (let c = 0; c < colCount; c++) {
    applyCellStyle(ws, 8, c, {
      font: { name: 'Calibri', sz: 9.5, bold: true, color: { rgb: BW.white } },
      fill: { fgColor: { rgb: BW.black } },
      alignment: {
        horizontal: c === 13 ? 'right' : c === 10 || c === 11 || c === 12 ? 'center' : 'left',
        vertical: 'center'
      },
      border: xlsBorder(BW.charcoal, 'thin')
    });
  }

  // Style Data Rows (zebra monochrome)
  for (let r = dataStartRow; r <= dataEndRow; r++) {
    const isAlt = (r - dataStartRow) % 2 === 1;
    const rowFill = isAlt ? BW.softBg : BW.white;
    for (let c = 0; c < colCount; c++) {
      const isRight = c === 13;
      const isCenter = c === 10 || c === 11 || c === 12;
      const isBold = c === 0 || c === 12 || c === 13;
      const style = {
        font: { name: 'Calibri', sz: 9.5, bold: isBold, color: { rgb: BW.darkText } },
        fill: { fgColor: { rgb: rowFill } },
        alignment: {
          horizontal: isRight ? 'right' : isCenter ? 'center' : 'left',
          vertical: 'center',
          wrapText: c === 5 || c === 9
        },
        border: xlsBorder(BW.border, 'thin')
      };
      if (c === 13) style.numFmt = '"PHP "#,##0.00';
      applyCellStyle(ws, r, c, style);
    }
  }

  // Style Grand Total Row
  for (let c = 0; c < colCount; c++) {
    const style = {
      font: { name: 'Calibri', sz: 10, bold: true, color: { rgb: BW.white } },
      fill: { fgColor: { rgb: BW.black } },
      alignment: {
        horizontal: c === 13 ? 'right' : c === 10 || c === 11 || c === 12 ? 'center' : 'left',
        vertical: 'center'
      },
      border: xlsBorder(BW.black, 'thin')
    };
    if (c === 13) style.numFmt = '"PHP "#,##0.00';
    applyCellStyle(ws, totalRowIdx, c, style);
  }

  // Style Brand Footer Row
  for (let c = 0; c < colCount; c++) {
    applyCellStyle(ws, brandFootRow, c, {
      font: { name: 'Calibri', sz: 8.5, italic: true, color: { rgb: BW.mutedText } },
      alignment: { horizontal: 'center', vertical: 'center' }
    });
  }

  ws['!cols'] = [
    { wch: 18 },
    { wch: 21 },
    { wch: 22 },
    { wch: 27 },
    { wch: 16 },
    { wch: 30 },
    { wch: 16 },
    { wch: 16 },
    { wch: 10 },
    { wch: 40 },
    { wch: 9 },
    { wch: 16 },
    { wch: 14 },
    { wch: 18 }
  ];

  ws['!rows'] = [
    { hpt: 32 }, // Row 0 Brand
    { hpt: 20 }, // Row 1 Subtitle
    { hpt: 18 }, // Row 2 Meta
    { hpt: 10 }, // Row 3 Spacer
    { hpt: 20 }, // Row 4 KPI labels
    { hpt: 28 }, // Row 5 KPI values
    { hpt: 12 }, // Row 6 Spacer
    { hpt: 22 }, // Row 7 Section header
    { hpt: 26 }  // Row 8 Table header
  ];

  // -------------------------------------------------------------------------
  // Sheet 2: Executive Summary (Payment & Status Breakdown)
  // -------------------------------------------------------------------------
  const sumRows = [
    ['LARO SPORTS™  —  EXECUTIVE ANALYTICS SUMMARY', '', '', ''],
    [`Report ID: ${stamp.reportId}  •  Generated: ${stamp.generatedAt}`, '', '', ''],
    ['', '', '', ''],
    ['KEY PERFORMANCE METRIC', 'VALUE', 'NOTES', ''],
    ['Gross Revenue (Excl. Cancelled)', metrics.totalSales, 'Net valid order total (PHP)', ''],
    ['Total Orders', orders.length, `${metrics.pendingCount} Pending/Processing • ${metrics.shippedCount} Shipped`, ''],
    ['Delivered Orders', metrics.completedCount, `${metrics.fulfillmentRate}% fulfillment rate`, ''],
    ['Cancelled Orders', metrics.cancelledCount, 'Excluded from gross revenue', ''],
    ['Average Order Value (AOV)', metrics.aov, 'Mean net revenue per valid order (PHP)', ''],
    ['Total Units Sold', metrics.totalUnits, 'Cumulative apparel & accessories units', ''],
    ['', '', '', ''],
    ['REVENUE BY PAYMENT METHOD', 'ORDERS', 'NET REVENUE (PHP)', 'SHARE'],
    ...(metrics.paymentBreakdown.length > 0
      ? metrics.paymentBreakdown.map((p) => [
          p.label,
          p.count,
          p.revenue,
          metrics.totalSales > 0 ? `${Math.round((p.revenue / metrics.totalSales) * 100)}%` : '0%'
        ])
      : [['No payment records', 0, 0, '0%']]),
    ['', '', '', ''],
    ['ORDERS BY FULFILLMENT STATUS', 'ORDERS', 'TOTAL VALUE (PHP)', 'SHARE'],
    ...(metrics.statusBreakdown.length > 0
      ? metrics.statusBreakdown.map((s) => [
          s.label,
          s.count,
          s.revenue,
          orders.length > 0 ? `${Math.round((s.count / orders.length) * 100)}%` : '0%'
        ])
      : [['No order status records', 0, 0, '0%']])
  ];

  const wsSum = XLSX.utils.aoa_to_sheet(sumRows);
  wsSum['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: 3 } }
  ];
  wsSum['!cols'] = [{ wch: 34 }, { wch: 16 }, { wch: 36 }, { wch: 14 }];
  wsSum['!rows'] = [{ hpt: 30 }, { hpt: 18 }, { hpt: 10 }, { hpt: 24 }];

  for (let c = 0; c < 4; c++) {
    applyCellStyle(wsSum, 0, c, {
      font: { name: 'Calibri', sz: 14, bold: true, color: { rgb: BW.white } },
      fill: { fgColor: { rgb: BW.black } },
      alignment: { horizontal: 'left', vertical: 'center' }
    });
    applyCellStyle(wsSum, 1, c, {
      font: { name: 'Calibri', sz: 9, italic: true, color: { rgb: 'A1A1AA' } },
      fill: { fgColor: { rgb: BW.charcoal } },
      alignment: { horizontal: 'left', vertical: 'center' }
    });
  }

  const payHeaderIdx = 11;
  const statusHeaderIdx = 11 + Math.max(1, metrics.paymentBreakdown.length) + 2;

  sumRows.forEach((row, r) => {
    if (r < 3) return;
    const isHeader = r === 3 || r === payHeaderIdx || r === statusHeaderIdx;
    const isBlank = row.every((v) => v === '');
    if (isBlank) return;

    for (let c = 0; c < 4; c++) {
      if (isHeader) {
        applyCellStyle(wsSum, r, c, {
          font: { name: 'Calibri', sz: 9.5, bold: true, color: { rgb: BW.white } },
          fill: { fgColor: { rgb: BW.black } },
          alignment: { horizontal: c >= 1 && c !== 2 ? 'right' : 'left', vertical: 'center' },
          border: xlsBorder(BW.black, 'thin')
        });
      } else {
        const isCurrency =
          (r === 4 && c === 1) ||
          (r === 8 && c === 1) ||
          (r > payHeaderIdx && r < statusHeaderIdx - 1 && c === 2) ||
          (r > statusHeaderIdx && c === 2);
        const st = {
          font: { name: 'Calibri', sz: 9.5, bold: c === 0 || isCurrency, color: { rgb: BW.darkText } },
          fill: { fgColor: { rgb: r % 2 === 0 ? BW.white : BW.softBg } },
          alignment: { horizontal: c >= 1 && !(r < payHeaderIdx && c === 2) ? 'right' : 'left', vertical: 'center' },
          border: xlsBorder(BW.border, 'thin')
        };
        if (isCurrency) st.numFmt = '"PHP "#,##0.00';
        applyCellStyle(wsSum, r, c, st);
      }
    }
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sales Ledger');
  XLSX.utils.book_append_sheet(wb, wsSum, 'Executive Summary');

  const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  const blob = new Blob([excelBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=UTF-8'
  });
  triggerDownload(blob, filename);
};

// ============================================================================
// 2. EXPORT TO PDF (.pdf) — LUXURY MONOCHROME BLACK & WHITE EXECUTIVE REPORT
// ============================================================================
export const exportSalesReportPDF = (rawOrders = [], fallbackMetrics = {}) => {
  const orders = rawOrders.map(normalizeOrder);
  const metrics = computeAnalytics(orders, fallbackMetrics);
  const stamp = getReportStamp();
  const filename = `LARO_SPORTS_Sales_Report_${stamp.today}.pdf`;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 38;

  // 1. Pure Black Brand Masthead Banner
  doc.setFillColor(...BW.rgbBlack);
  doc.rect(0, 0, pageWidth, 82, 'F');

  // Subtle vertical white editorial bar on left
  doc.setFillColor(...BW.rgbWhite);
  doc.rect(margin, 18, 3, 46, 'F');

  doc.setTextColor(...BW.rgbWhite);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(22);
  doc.text('LARO SPORTS', margin + 12, 38);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(210, 210, 215);
  doc.text('OFFICIAL SALES & REVENUE REPORT  |  PAIN STAIN 2025 COLLECTION', margin + 12, 54);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(150, 150, 160);
  doc.text('WE ONLY COME OUT AT NIGHT  •  STREETWEAR E-COMMERCE ANALYTICS', margin + 12, 66);

  // Right-aligned metadata block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(...BW.rgbWhite);
  doc.text(`REPORT ID: ${stamp.reportId}`, pageWidth - margin, 34, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(200, 200, 205);
  doc.text(`Generated: ${stamp.generatedAt}`, pageWidth - margin, 48, { align: 'right' });
  doc.text('CONFIDENTIAL — INTERNAL ADMIN USE', pageWidth - margin, 62, { align: 'right' });

  // 2. 4 Monochrome KPI Cards (White cards, dark border, solid black left bar)
  const cardY = 98;
  const cardH = 58;
  const gap = 12;
  const cardW = (pageWidth - margin * 2 - gap * 3) / 4;

  const kpis = [
    {
      label: 'GROSS REVENUE',
      value: `PHP ${formatPhp(metrics.totalSales)}`,
      sub: 'Excludes cancelled orders'
    },
    {
      label: 'TOTAL ORDERS',
      value: `${orders.length} Orders`,
      sub: `${metrics.pendingCount} Pending/Proc • ${metrics.shippedCount} Shipped`
    },
    {
      label: 'AVG ORDER VALUE',
      value: `PHP ${formatPhp(metrics.aov)}`,
      sub: `${metrics.totalUnits} total units ordered`
    },
    {
      label: 'DELIVERED & RATE',
      value: `${metrics.completedCount} (${metrics.fulfillmentRate}%)`,
      sub: `${metrics.cancelledCount} cancelled orders`
    }
  ];

  kpis.forEach((kpi, idx) => {
    const x = margin + idx * (cardW + gap);
    doc.setFillColor(...BW.rgbWhite);
    doc.roundedRect(x, cardY, cardW, cardH, 3, 3, 'F');
    doc.setDrawColor(...BW.rgbCharcoal);
    doc.setLineWidth(0.75);
    doc.roundedRect(x, cardY, cardW, cardH, 3, 3, 'S');

    // Left solid black accent strip
    doc.setFillColor(...BW.rgbBlack);
    doc.rect(x, cardY, 4, cardH, 'F');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BW.rgbMuted);
    doc.text(kpi.label, x + 12, cardY + 16);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13.5);
    doc.setTextColor(...BW.rgbBlack);
    doc.text(kpi.value, x + 12, cardY + 35);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...BW.rgbMuted);
    doc.text(kpi.sub, x + 12, cardY + 49);
  });

  // 3. Section 01 Header
  const sec1Y = cardY + cardH + 22;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BW.rgbBlack);
  doc.text('01  /  ORDER TRANSACTIONS LEDGER', margin, sec1Y);

  doc.setDrawColor(...BW.rgbBlack);
  doc.setLineWidth(1.2);
  doc.line(margin, sec1Y + 5, pageWidth - margin, sec1Y + 5);

  const tableBody =
    orders.length === 0
      ? [['—', '—', 'No orders recorded for the selected scope/filter.', '—', '—', '—', 'PHP 0.00']]
      : orders.map((o) => [
          o.orderNumber,
          formatDate(o.createdAt),
          `${o.customerName}\n${o.customerEmail}`,
          formatItemsSummary(o.items, ', '),
          String(o.paymentMethod).toUpperCase(),
          String(o.status).toUpperCase(),
          `PHP ${formatPhp(o.totalAmount)}`
        ]);

  autoTable(doc, {
    startY: sec1Y + 11,
    head: [['ORDER #', 'DATE & TIME', 'CUSTOMER', 'ITEMS & SIZES', 'PAYMENT', 'STATUS', 'TOTAL']],
    body: tableBody,
    foot: [
      [
        `TOTAL (${orders.length} ORDERS)`,
        '',
        '',
        `TOTAL UNITS: ${metrics.totalUnits}`,
        '',
        `${metrics.fulfillmentRate}% DELIV.`,
        `PHP ${formatPhp(metrics.totalSales)}`
      ]
    ],
    showFoot: 'lastPage',
    theme: 'grid',
    headStyles: {
      fillColor: BW.rgbBlack,
      textColor: BW.rgbWhite,
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
      cellPadding: 7,
      lineColor: BW.rgbCharcoal,
      lineWidth: 0.5
    },
    footStyles: {
      fillColor: BW.rgbBlack,
      textColor: BW.rgbWhite,
      fontStyle: 'bold',
      fontSize: 8.5,
      cellPadding: 7,
      lineColor: BW.rgbBlack
    },
    styles: {
      font: 'helvetica',
      fontSize: 8,
      textColor: BW.rgbDarkText,
      cellPadding: 6,
      valign: 'middle',
      lineColor: BW.rgbBorder,
      lineWidth: 0.4
    },
    alternateRowStyles: {
      fillColor: BW.rgbSoftBg
    },
    columnStyles: {
      0: { cellWidth: 86, fontStyle: 'bold', textColor: BW.rgbBlack },
      1: { cellWidth: 96 },
      2: { cellWidth: 132 },
      3: { cellWidth: 'auto' },
      4: { cellWidth: 74, halign: 'center' },
      5: { cellWidth: 74, halign: 'center', fontStyle: 'bold', textColor: BW.rgbBlack },
      6: { cellWidth: 92, halign: 'right', fontStyle: 'bold', textColor: BW.rgbBlack }
    },
    margin: { left: margin, right: margin, bottom: 44 }
  });

  // 4. Section 02: Payment & Status Breakdown Side-by-Side
  let sec2Y = (doc.lastAutoTable?.finalY || 300) + 22;
  if (sec2Y > pageHeight - 140) {
    doc.addPage();
    sec2Y = 48;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...BW.rgbBlack);
  doc.text('02  /  REVENUE & FULFILLMENT BREAKDOWN', margin, sec2Y);

  doc.setDrawColor(...BW.rgbBlack);
  doc.setLineWidth(1.2);
  doc.line(margin, sec2Y + 5, pageWidth - margin, sec2Y + 5);

  const halfW = (pageWidth - margin * 2 - 16) / 2;

  autoTable(doc, {
    startY: sec2Y + 12,
    head: [['PAYMENT METHOD', 'ORDERS', 'NET REVENUE']],
    body:
      metrics.paymentBreakdown.length > 0
        ? metrics.paymentBreakdown.map((p) => [p.label, String(p.count), `PHP ${formatPhp(p.revenue)}`])
        : [['No records', '0', 'PHP 0.00']],
    theme: 'grid',
    tableWidth: halfW,
    margin: { left: margin, bottom: 44 },
    headStyles: { fillColor: BW.rgbCharcoal, textColor: BW.rgbWhite, fontSize: 8, cellPadding: 5.5 },
    styles: { fontSize: 8, textColor: BW.rgbDarkText, cellPadding: 5, lineColor: BW.rgbBorder, lineWidth: 0.4 },
    alternateRowStyles: { fillColor: BW.rgbSoftBg },
    columnStyles: {
      0: { fontStyle: 'bold' },
      1: { halign: 'center', cellWidth: 55 },
      2: { halign: 'right', fontStyle: 'bold', cellWidth: 95 }
    }
  });

  autoTable(doc, {
    startY: sec2Y + 12,
    head: [['ORDER STATUS', 'ORDERS', 'TOTAL VALUE']],
    body:
      metrics.statusBreakdown.length > 0
        ? metrics.statusBreakdown.map((s) => [s.label, String(s.count), `PHP ${formatPhp(s.revenue)}`])
        : [['No records', '0', 'PHP 0.00']],
    theme: 'grid',
    tableWidth: halfW,
    margin: { left: margin + halfW + 16, bottom: 44 },
    headStyles: { fillColor: BW.rgbCharcoal, textColor: BW.rgbWhite, fontSize: 8, cellPadding: 5.5 },
    styles: { fontSize: 8, textColor: BW.rgbDarkText, cellPadding: 5, lineColor: BW.rgbBorder, lineWidth: 0.4 },
    alternateRowStyles: { fillColor: BW.rgbSoftBg },
    columnStyles: {
      0: { fontStyle: 'bold' },
      1: { halign: 'center', cellWidth: 55 },
      2: { halign: 'right', fontStyle: 'bold', cellWidth: 95 }
    }
  });

  // 5. Consistent Monochrome Footer with exact "PAGE X OF Y" on every page
  const totalPages = doc.internal.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...BW.rgbBorder);
    doc.setLineWidth(0.6);
    doc.line(margin, pageHeight - 32, pageWidth - margin, pageHeight - 32);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(...BW.rgbMuted);
    doc.text(
      'LARO SPORTS™  •  WE ONLY COME OUT AT NIGHT  •  CONFIDENTIAL SALES REPORT',
      margin,
      pageHeight - 19
    );
    doc.text(`PAGE ${p} OF ${totalPages}`, pageWidth - margin, pageHeight - 19, { align: 'right' });
  }

  doc.save(filename);
};

// ============================================================================
// 3. EXPORT TO WORD (.docx) — EDITORIAL MONOCHROME BLACK & WHITE REPORT
// ============================================================================
const cellPadding = { top: 100, bottom: 100, left: 120, right: 120 };
const noBorders = {
  top: { style: BorderStyle.NONE, size: 0, color: BW.white },
  bottom: { style: BorderStyle.NONE, size: 0, color: BW.white },
  left: { style: BorderStyle.NONE, size: 0, color: BW.white },
  right: { style: BorderStyle.NONE, size: 0, color: BW.white }
};

export const exportSalesReportDOCX = async (rawOrders = [], fallbackMetrics = {}) => {
  const orders = rawOrders.map(normalizeOrder);
  const metrics = computeAnalytics(orders, fallbackMetrics);
  const stamp = getReportStamp();
  const filename = `LARO_SPORTS_Sales_Report_${stamp.today}.docx`;

  const darkHeaderBorders = {
    top: { style: BorderStyle.SINGLE, size: 4, color: BW.black },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BW.black },
    left: { style: BorderStyle.SINGLE, size: 2, color: BW.charcoal },
    right: { style: BorderStyle.SINGLE, size: 2, color: BW.charcoal }
  };

  const gridCellBorders = {
    top: { style: BorderStyle.SINGLE, size: 2, color: BW.border },
    bottom: { style: BorderStyle.SINGLE, size: 2, color: BW.border },
    left: { style: BorderStyle.SINGLE, size: 2, color: BW.border },
    right: { style: BorderStyle.SINGLE, size: 2, color: BW.border }
  };

  const kpiCardBorders = {
    top: { style: BorderStyle.SINGLE, size: 18, color: BW.black },
    bottom: { style: BorderStyle.SINGLE, size: 4, color: BW.border },
    left: { style: BorderStyle.SINGLE, size: 4, color: BW.border },
    right: { style: BorderStyle.SINGLE, size: 4, color: BW.border }
  };

  // 1. Full-Width Pure Black Brand Masthead Table
  const mastheadTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: [
          new TableCell({
            width: { size: 62, type: WidthType.PERCENTAGE },
            borders: noBorders,
            shading: { fill: BW.black, type: ShadingType.CLEAR },
            margins: { top: 200, bottom: 200, left: 240, right: 160 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                spacing: { after: 40 },
                children: [
                  new TextRun({
                    text: 'LARO SPORTS™',
                    bold: true,
                    size: 40,
                    font: 'Calibri',
                    color: BW.white
                  })
                ]
              }),
              new Paragraph({
                spacing: { after: 20 },
                children: [
                  new TextRun({
                    text: 'OFFICIAL SALES & REVENUE REPORT  •  PAIN STAIN 2025',
                    bold: true,
                    size: 18,
                    font: 'Calibri',
                    color: 'D4D4D8'
                  })
                ]
              }),
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'WE ONLY COME OUT AT NIGHT  •  STREETWEAR STORE ANALYTICS',
                    size: 15,
                    font: 'Calibri',
                    color: 'A1A1AA'
                  })
                ]
              })
            ]
          }),
          new TableCell({
            width: { size: 38, type: WidthType.PERCENTAGE },
            borders: noBorders,
            shading: { fill: BW.black, type: ShadingType.CLEAR },
            margins: { top: 200, bottom: 200, left: 160, right: 240 },
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 40 },
                children: [
                  new TextRun({
                    text: `REPORT ID: ${stamp.reportId}`,
                    bold: true,
                    size: 18,
                    font: 'Calibri',
                    color: BW.white
                  })
                ]
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                spacing: { after: 30 },
                children: [
                  new TextRun({
                    text: `Generated: ${stamp.generatedAt}`,
                    size: 17,
                    font: 'Calibri',
                    color: 'D4D4D8'
                  })
                ]
              }),
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: 'CONFIDENTIAL ADMIN DOCUMENT',
                    bold: true,
                    size: 15,
                    font: 'Calibri',
                    color: 'A1A1AA'
                  })
                ]
              })
            ]
          })
        ]
      })
    ]
  });

  // 2. 4-Column Horizontal Monochrome KPI Grid
  const kpiItems = [
    { label: 'GROSS REVENUE', value: `PHP ${formatPhp(metrics.totalSales)}`, sub: 'Excl. cancelled orders' },
    { label: 'TOTAL ORDERS', value: `${orders.length} Orders`, sub: `${metrics.pendingCount} Active • ${metrics.shippedCount} Shipped` },
    { label: 'AVERAGE ORDER VALUE', value: `PHP ${formatPhp(metrics.aov)}`, sub: `${metrics.totalUnits} total units` },
    { label: 'FULFILLMENT RATE', value: `${metrics.completedCount} (${metrics.fulfillmentRate}%)`, sub: `${metrics.cancelledCount} cancelled` }
  ];

  const kpiTable = new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [
      new TableRow({
        children: kpiItems.map(
          (k) =>
            new TableCell({
              width: { size: 25, type: WidthType.PERCENTAGE },
              borders: kpiCardBorders,
              shading: { fill: BW.softBg, type: ShadingType.CLEAR },
              margins: { top: 140, bottom: 140, left: 160, right: 160 },
              children: [
                new Paragraph({
                  spacing: { after: 50 },
                  children: [
                    new TextRun({
                      text: k.label,
                      bold: true,
                      size: 15,
                      font: 'Calibri',
                      color: BW.mutedText
                    })
                  ]
                }),
                new Paragraph({
                  spacing: { after: 40 },
                  children: [
                    new TextRun({
                      text: k.value,
                      bold: true,
                      size: 28,
                      font: 'Calibri',
                      color: BW.black
                    })
                  ]
                }),
                new Paragraph({
                  children: [
                    new TextRun({
                      text: k.sub,
                      size: 15,
                      font: 'Calibri',
                      color: BW.mutedText
                    })
                  ]
                })
              ]
            })
        )
      })
    ]
  });

  // 3. Section Heading Builder (monochrome tracked header with black bottom rule)
  const makeSectionHeader = (title) =>
    new Paragraph({
      spacing: { before: 260, after: 120 },
      border: {
        bottom: { style: BorderStyle.SINGLE, size: 12, color: BW.black, space: 4 }
      },
      children: [
        new TextRun({
          text: title,
          bold: true,
          size: 21,
          font: 'Calibri',
          color: BW.black
        })
      ]
    });

  // 4. Orders Transactions Ledger Table (Landscape-optimized)
  const orderHeaders = [
    { text: 'ORDER #', align: AlignmentType.LEFT },
    { text: 'DATE & TIME', align: AlignmentType.LEFT },
    { text: 'CUSTOMER', align: AlignmentType.LEFT },
    { text: 'CONTACT', align: AlignmentType.LEFT },
    { text: 'ITEMS & SIZES', align: AlignmentType.LEFT },
    { text: 'PAYMENT', align: AlignmentType.CENTER },
    { text: 'STATUS', align: AlignmentType.CENTER },
    { text: 'TOTAL', align: AlignmentType.RIGHT }
  ];

  const orderRows = [
    new TableRow({
      tableHeader: true,
      children: orderHeaders.map(
        (h) =>
          new TableCell({
            borders: darkHeaderBorders,
            shading: { fill: BW.black, type: ShadingType.CLEAR },
            margins: cellPadding,
            verticalAlign: VerticalAlign.CENTER,
            children: [
              new Paragraph({
                alignment: h.align,
                children: [
                  new TextRun({
                    text: h.text,
                    bold: true,
                    size: 17,
                    font: 'Calibri',
                    color: BW.white
                  })
                ]
              })
            ]
          })
      )
    })
  ];

  if (orders.length === 0) {
    orderRows.push(
      new TableRow({
        children: [
          new TableCell({ borders: gridCellBorders, margins: cellPadding, children: [new Paragraph('—')] }),
          new TableCell({ borders: gridCellBorders, margins: cellPadding, children: [new Paragraph('—')] }),
          new TableCell({
            borders: gridCellBorders,
            margins: cellPadding,
            children: [
              new Paragraph({
                children: [
                  new TextRun({
                    text: 'No orders recorded for the selected scope/filter.',
                    italics: true,
                    size: 17,
                    font: 'Calibri',
                    color: BW.mutedText
                  })
                ]
              })
            ]
          }),
          new TableCell({ borders: gridCellBorders, margins: cellPadding, children: [new Paragraph('—')] }),
          new TableCell({ borders: gridCellBorders, margins: cellPadding, children: [new Paragraph('—')] }),
          new TableCell({ borders: gridCellBorders, margins: cellPadding, children: [new Paragraph('—')] }),
          new TableCell({ borders: gridCellBorders, margins: cellPadding, children: [new Paragraph('—')] }),
          new TableCell({
            borders: gridCellBorders,
            margins: cellPadding,
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [new TextRun({ text: 'PHP 0.00', bold: true, size: 17, font: 'Calibri', color: BW.black })]
              })
            ]
          })
        ]
      })
    );
  } else {
    orders.forEach((o, idx) => {
      const fill = idx % 2 === 1 ? BW.softBg : BW.white;
      const makeCell = (text, opts = {}) =>
        new TableCell({
          borders: gridCellBorders,
          shading: { fill, type: ShadingType.CLEAR },
          margins: cellPadding,
          verticalAlign: VerticalAlign.CENTER,
          children: [
            new Paragraph({
              alignment: opts.align || AlignmentType.LEFT,
              children: [
                new TextRun({
                  text,
                  bold: Boolean(opts.bold),
                  size: opts.size || 16,
                  font: 'Calibri',
                  color: opts.color || BW.darkText
                })
              ]
            })
          ]
        });

      orderRows.push(
        new TableRow({
          children: [
            makeCell(o.orderNumber, { bold: true, color: BW.black }),
            makeCell(formatDate(o.createdAt)),
            makeCell(o.customerName, { bold: true }),
            makeCell(`${o.customerEmail} | ${o.customerPhone}`, { size: 15, color: BW.mutedText }),
            makeCell(formatItemsSummary(o.items, '; '), { size: 15 }),
            makeCell(String(o.paymentMethod).toUpperCase(), { align: AlignmentType.CENTER }),
            makeCell(String(o.status).toUpperCase(), { align: AlignmentType.CENTER, bold: true, color: BW.black }),
            makeCell(`PHP ${formatPhp(o.totalAmount)}`, { align: AlignmentType.RIGHT, bold: true, color: BW.black })
          ]
        })
      );
    });
  }

  // Grand Total Black Row
  const makeTotalCell = (text, align = AlignmentType.LEFT) =>
    new TableCell({
      borders: darkHeaderBorders,
      shading: { fill: BW.black, type: ShadingType.CLEAR },
      margins: cellPadding,
      verticalAlign: VerticalAlign.CENTER,
      children: [
        new Paragraph({
          alignment: align,
          children: [
            new TextRun({ text, bold: true, size: 17, font: 'Calibri', color: BW.white })
          ]
        })
      ]
    });

  orderRows.push(
    new TableRow({
      children: [
        makeTotalCell(`GRAND TOTAL (${orders.length})`),
        makeTotalCell(''),
        makeTotalCell(''),
        makeTotalCell(''),
        makeTotalCell(`TOTAL UNITS: ${metrics.totalUnits}`),
        makeTotalCell('NET', AlignmentType.CENTER),
        makeTotalCell(`${metrics.fulfillmentRate}% DELIV.`, AlignmentType.CENTER),
        makeTotalCell(`PHP ${formatPhp(metrics.totalSales)}`, AlignmentType.RIGHT)
      ]
    })
  );

  // 5. Breakdown Summary Table (Payment Methods & Order Statuses)
  const breakdownRows = [
    new TableRow({
      tableHeader: true,
      children: ['CATEGORY', 'LABEL', 'ORDERS', 'REVENUE / VALUE (PHP)'].map(
        (h, i) =>
          new TableCell({
            borders: darkHeaderBorders,
            shading: { fill: BW.charcoal, type: ShadingType.CLEAR },
            margins: cellPadding,
            children: [
              new Paragraph({
                alignment: i >= 2 ? AlignmentType.RIGHT : AlignmentType.LEFT,
                children: [new TextRun({ text: h, bold: true, size: 16, font: 'Calibri', color: BW.white })]
              })
            ]
          })
      )
    })
  ];

  const breakdownData = [
    ...metrics.paymentBreakdown.map((p) => ['Payment Method', p.label, p.count, p.revenue]),
    ...metrics.statusBreakdown.map((s) => ['Fulfillment Status', s.label, s.count, s.revenue])
  ];

  if (breakdownData.length === 0) {
    breakdownData.push(['Summary', 'No transactions in selected scope', 0, 0]);
  }

  breakdownData.forEach(([cat, label, count, rev], idx) => {
    const fill = idx % 2 === 1 ? BW.softBg : BW.white;
    breakdownRows.push(
      new TableRow({
        children: [cat, label, String(count), `PHP ${formatPhp(rev)}`].map(
          (val, i) =>
            new TableCell({
              borders: gridCellBorders,
              shading: { fill, type: ShadingType.CLEAR },
              margins: cellPadding,
              children: [
                new Paragraph({
                  alignment: i >= 2 ? AlignmentType.RIGHT : AlignmentType.LEFT,
                  children: [
                    new TextRun({
                      text: val,
                      bold: i === 1 || i === 3,
                      size: 16,
                      font: 'Calibri',
                      color: i === 0 ? BW.mutedText : BW.black
                    })
                  ]
                })
              ]
            })
        )
      })
    );
  });

  const doc = new Document({
    sections: [
      {
        properties: {
          page: {
            size: { orientation: PageOrientation.LANDSCAPE },
            margin: { top: 720, right: 720, bottom: 720, left: 720 }
          }
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.CENTER,
                border: {
                  top: { style: BorderStyle.SINGLE, size: 4, color: BW.border, space: 6 }
                },
                children: [
                  new TextRun({
                    text: 'LARO SPORTS™  •  PAIN STAIN 2025  •  WE ONLY COME OUT AT NIGHT  •  Page ',
                    size: 15,
                    font: 'Calibri',
                    color: BW.mutedText
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 15, font: 'Calibri', color: BW.black, bold: true }),
                  new TextRun({ text: ' of ', size: 15, font: 'Calibri', color: BW.mutedText }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 15, font: 'Calibri', color: BW.black, bold: true })
                ]
              })
            ]
          })
        },
        children: [
          mastheadTable,
          new Paragraph({ spacing: { before: 160, after: 0 }, text: '' }),
          kpiTable,
          makeSectionHeader('01  |  ORDER TRANSACTIONS LEDGER'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: orderRows
          }),
          makeSectionHeader('02  |  REVENUE & FULFILLMENT BREAKDOWN'),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: breakdownRows
          })
        ]
      }
    ]
  });

  const blob = await Packer.toBlob(doc);
  triggerDownload(blob, filename);
};
