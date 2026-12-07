import { CATEGORIES } from "@/constants/categories";

export const REPORT_HEADERS = [
  "Tanggal",
  "Nama",
  "Tipe",
  "Kategori",
  "Nominal (IDR)",
  "Catatan",
];
const TYPE_NAMES = {
  income: "Pemasukan",
  expense: "Pengeluaran",
  transfer: "Transfer",
};

export function mapReportRows(transactions) {
  return transactions.map((transaction) => {
    const amount = Number(transaction.amount);
    if (!Number.isSafeInteger(amount) || amount < 0) {
      throw new Error(
        "Laporan berisi nominal rupiah yang tidak valid. Periksa transaksi terlebih dahulu.",
      );
    }
    return [
      String(transaction.date || "").slice(0, 10),
      String(transaction.name || ""),
      TYPE_NAMES[transaction.type] || String(transaction.type || ""),
      CATEGORIES.find((category) => category.id === transaction.categoryId)
        ?.name || String(transaction.categoryId || "Lainnya"),
      amount,
      String(transaction.note || ""),
    ];
  });
}

export function buildReportCsv(transactions) {
  const escape = (value) => {
    let text = String(value);
    if (/^[\s]*[=+\-@]|^[\t\r\n]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return (
    "\uFEFF" +
    [REPORT_HEADERS, ...mapReportRows(transactions)]
      .map((row) => row.map(escape).join(","))
      .join("\r\n")
  );
}

function downloadBlob(blob, name) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.append(anchor);
  try {
    anchor.click();
  } finally {
    anchor.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function exportReportCsv(transactions, name) {
  downloadBlob(
    new Blob([buildReportCsv(transactions)], {
      type: "text/csv;charset=utf-8;",
    }),
    `${name}.csv`,
  );
}

export async function exportReportPdf(transactions, name, title) {
  const rows = mapReportRows(transactions);
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const document = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });
  const generated = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date());
  const number = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
  document.setProperties({
    title,
    subject: "Laporan transaksi keuangan",
    author: "Cashflowy",
  });
  autoTable(document, {
    head: [REPORT_HEADERS],
    body: rows.map((row) =>
      row.map((value, index) =>
        index === 4 ? `Rp ${number.format(value)}` : value,
      ),
    ),
    startY: 38,
    margin: { top: 38, bottom: 17, left: 14, right: 14 },
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 3.2,
      textColor: [35, 47, 68],
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [255, 145, 61],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [255, 248, 240] },
    columnStyles: {
      0: { cellWidth: 25 },
      1: { cellWidth: 55 },
      2: { cellWidth: 25 },
      3: { cellWidth: 44 },
      4: { cellWidth: 36, halign: "right" },
    },
    didDrawPage: () => {
      document.setFont("helvetica", "bold");
      document.setFontSize(19);
      document.setTextColor(255, 132, 34);
      document.text("Cashflowy", 14, 15);
      document.setFontSize(12);
      document.setTextColor(35, 47, 68);
      document.text(title, 14, 24);
      document.setFont("helvetica", "normal");
      document.setFontSize(8);
      document.setTextColor(103, 112, 126);
      document.text(
        `${rows.length} transaksi | IDR | Dibuat ${generated}`,
        14,
        31,
      );
    },
  });
  const pages = document.getNumberOfPages();
  for (let page = 1; page <= pages; page += 1) {
    document.setPage(page);
    document.setFontSize(8);
    document.setTextColor(103, 112, 126);
    document.text(
      `Halaman ${page} dari ${pages}`,
      document.internal.pageSize.getWidth() - 14,
      document.internal.pageSize.getHeight() - 8,
      { align: "right" },
    );
  }
  downloadBlob(document.output("blob"), `${name}.pdf`);
}

export async function exportReportExcel(transactions, name, title) {
  const rows = mapReportRows(transactions);
  const module = await import("exceljs");
  const ExcelJS = module.default || module;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Cashflowy";
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet("Transaksi", {
    views: [{ state: "frozen", ySplit: 4 }],
  });
  worksheet.columns = [
    { width: 15 },
    { width: 32 },
    { width: 18 },
    { width: 25 },
    { width: 23 },
    { width: 48 },
  ];
  worksheet.mergeCells("A1:F1");
  worksheet.getCell("A1").value = `Cashflowy — ${title}`;
  worksheet.getCell("A1").font = {
    name: "Calibri",
    size: 18,
    bold: true,
    color: { argb: "FFFF913D" },
  };
  worksheet.getRow(1).height = 32;
  worksheet.mergeCells("A2:F2");
  worksheet.getCell("A2").value =
    `${rows.length} transaksi · Mata uang IDR · Dibuat ${new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date())}`;
  worksheet.getCell("A2").font = {
    name: "Calibri",
    size: 10,
    color: { argb: "FF67707E" },
  };
  worksheet.getRow(4).values = REPORT_HEADERS;
  worksheet.getRow(4).height = 25;
  worksheet.getRow(4).eachCell((cell) => {
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFFF913D" },
    };
    cell.font = { name: "Calibri", bold: true, color: { argb: "FFFFFFFF" } };
    cell.alignment = { vertical: "middle" };
  });
  rows.forEach((values, index) => {
    const row = worksheet.addRow(values);
    row.eachCell((cell) => {
      cell.font = { name: "Calibri", size: 11 };
      cell.alignment = { vertical: "top", wrapText: true };
      if (index % 2 === 0)
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFFF8F0" },
        };
    });
    row.getCell(5).numFmt = '"Rp" #,##0';
  });
  worksheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: rows.length + 4, column: 6 },
  };
  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${name}.xlsx`,
  );
}
