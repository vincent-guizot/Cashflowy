import { describe, expect, it } from "vitest";
import {
  budgetInMonth,
  budgetPeriodKey,
  budgetPeriodRange,
} from "./budget-period";

describe("periode budget", () => {
  it("menerima hari kabisat dan menolak tanggal serta minggu ISO yang tidak ada", () => {
    expect(budgetPeriodRange("daily", "2028-02-29")).toEqual({
      start: "2028-02-29",
      end: "2028-03-01",
    });
    expect(budgetPeriodRange("daily", "2026-02-30")).toBeNull();
    expect(budgetPeriodRange("weekly", "2025-W53")).toBeNull();
    expect(budgetPeriodRange("monthly", "2026-13")).toBeNull();
    expect(budgetPeriodRange("yearly", "0099")).toBeNull();
    expect(budgetPeriodRange("monthly", "2201-01")).toBeNull();
  });
  it("menggunakan tahun ISO saat minggu melewati pergantian tahun", () => {
    expect(budgetPeriodKey("weekly", "2027-01-01")).toBe("2026-W53");
    expect(budgetPeriodRange("weekly", "2026-W53")).toEqual({
      start: "2026-12-28",
      end: "2027-01-04",
    });
    expect(
      budgetInMonth({ periodType: "weekly", periodKey: "2026-W53" }, "2026-12"),
    ).toBe(true);
    expect(
      budgetInMonth({ periodType: "weekly", periodKey: "2026-W53" }, "2027-01"),
    ).toBe(true);
    expect(
      budgetInMonth({ periodType: "weekly", periodKey: "2026-W53" }, "2027-02"),
    ).toBe(false);
  });
  it("menampilkan budget tahunan dan format bulanan lama pada bulan yang sesuai", () => {
    expect(
      budgetInMonth({ periodType: "yearly", periodKey: "2026" }, "2026-12"),
    ).toBe(true);
    expect(budgetInMonth({ month: "2026-12" }, "2026-12")).toBe(true);
    expect(budgetInMonth({ month: "2026-12" }, "2027-01")).toBe(false);
  });
});
