import { describe, it, expect } from "vitest";
import { getRecords, saveRecord, removeRecord } from "./records";
describe("batas operasi tanpa konfigurasi Firebase", () => {
  it("menolak pembacaan dan penulisan tanpa mengaku berhasil", async () => {
    await expect(getRecords("transactions")).rejects.toThrow("Masuk");
    await expect(
      saveRecord("wallets", { name: "Tunai", openingBalance: 0 }),
    ).rejects.toThrow("Masuk");
    await expect(removeRecord("transactions", "anything")).rejects.toThrow(
      "Masuk",
    );
  });
});
