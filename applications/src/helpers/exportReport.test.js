import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ExcelJS from "exceljs";
import {
  buildReportCsv,
  exportReportExcel,
  exportReportPdf,
  mapReportRows,
} from "./exportReport";

const transaction = {
  id: "t1",
  date: "2026-12-03T09:00:00",
  name: '=HYPERLINK("unsafe")',
  type: "expense",
  categoryId: "food",
  amount: 42000,
  note: "Makan siang, bersama teman",
};
let createObjectURL;

function read(blob, binary = false) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    if (binary) reader.readAsArrayBuffer(blob);
    else reader.readAsText(blob);
  });
}

beforeEach(() => {
  createObjectURL = vi.fn(() => "blob:report-output");
  Object.defineProperty(URL, "createObjectURL", {
    configurable: true,
    value: createObjectURL,
  });
  Object.defineProperty(URL, "revokeObjectURL", {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

describe("ekspor laporan", () => {
  it("memetakan kategori dan tipe tanpa mengubah nominal rupiah menjadi string", () => {
    expect(mapReportRows([transaction])).toEqual([
      [
        "2026-12-03",
        '=HYPERLINK("unsafe")',
        "Pengeluaran",
        "Makanan & Minuman",
        42000,
        "Makan siang, bersama teman",
      ],
    ]);
    expect(() => mapReportRows([{ ...transaction, amount: 0.1 }])).toThrow(
      "nominal rupiah",
    );
  });

  it("mengamankan formula CSV meskipun didahului spasi dan mengutip tanda koma", () => {
    const csv = buildReportCsv([
      { ...transaction, name: "  =SUM(A1)", note: 'Halo, "teman"' },
    ]);
    expect(csv).toContain('"\'  =SUM(A1)"');
    expect(csv).toContain('"Halo, ""teman"""');
  });

  it("menghasilkan workbook Excel yang terbaca dengan nominal numerik dan teks literal", async () => {
    await exportReportExcel([transaction], "cashflowy", "Laporan Desember");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0];
    expect(blob.type).toContain("spreadsheetml.sheet");
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await read(blob, true));
    const sheet = workbook.getWorksheet("Transaksi");
    expect(sheet.getCell("E5").value).toBe(42000);
    expect(sheet.getCell("E5").numFmt).toContain("Rp");
    expect(sheet.getCell("B5").value).toBe('=HYPERLINK("unsafe")');
    expect(sheet.getCell("B5").type).toBe(ExcelJS.ValueType.String);
    expect(sheet.getCell("A1").value).toContain("Laporan Desember");
  });

  it("menghasilkan dokumen PDF sungguhan dengan judul dan data transaksi", async () => {
    await exportReportPdf([transaction], "cashflowy", "Laporan Desember");
    expect(createObjectURL).toHaveBeenCalledTimes(1);
    const blob = createObjectURL.mock.calls[0][0];
    const pdf = await read(blob);
    expect(blob.type).toBe("application/pdf");
    expect(pdf.startsWith("%PDF-")).toBe(true);
    expect(pdf).toContain("Cashflowy");
    expect(pdf).toContain("Laporan Desember");
    expect(pdf).toContain("Rp 42.000");
  });
});
