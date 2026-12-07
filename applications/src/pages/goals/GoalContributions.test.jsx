import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { GoalContributions } from "./GoalContributions";

const service = vi.hoisted(() => ({
  list: vi.fn(),
  save: vi.fn(),
  remove: vi.fn(),
}));
const finance = vi.hoisted(() => ({ wallets: [], canWrite: true }));
vi.mock("@/services/firestore/contributions.service", () => ({
  contributionsService: service,
}));
vi.mock("@/hooks/useFinance", () => ({
  useFinance: () => ({
    user: { uid: "alice" },
    canRead: true,
    canWrite: finance.canWrite,
    wallets: finance.wallets,
  }),
}));
const clients = [];
function open() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <GoalContributions goal={{ id: "goal-1", name: "Liburan" }} />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  finance.canWrite = true;
  finance.wallets = [{ id: "cash", name: "Tunai", isActive: true }];
  service.list.mockReset().mockResolvedValue([]);
  service.save.mockReset().mockResolvedValue("contribution-id");
  service.remove.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
  vi.restoreAllMocks();
});

describe("goal contribution history", () => {
  it("menampilkan riwayat tanpa mengaktifkan perubahan dalam mode baca", async () => {
    finance.canWrite = false;
    service.list.mockResolvedValue([
      { id: "past", amount: 100, contributionDate: "2026-12-05" },
    ]);
    open();
    expect(
      await screen.findByRole("button", { name: /^Edit setoran/ }),
    ).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Simpan Setoran" }),
    ).toBeDisabled();
  });

  it("retains the inactive wallet referenced by the selected historical contribution", async () => {
    finance.wallets.push({ id: "old", name: "Wallet lama", isActive: false });
    service.list.mockResolvedValue([
      {
        id: "past",
        amount: 100,
        contributionDate: "2026-12-05",
        walletId: "old",
        notes: "",
      },
    ]);
    open();
    await userEvent.click(
      await screen.findByRole("button", { name: /^Edit setoran/ }),
    );
    expect(screen.getByLabelText("Referensi wallet (opsional)")).toHaveValue(
      "old",
    );
    expect(
      screen.getByRole("option", { name: "Wallet lama · Nonaktif" }),
    ).toBeInTheDocument();
  });

  it("preserves the same contribution ID and input when a failed save is retried", async () => {
    service.save.mockRejectedValueOnce(new Error("Koneksi terputus"));
    open();
    await screen.findByText("Belum ada setoran.");
    await userEvent.type(screen.getByLabelText("Nominal setoran (Rp)"), "500");
    await userEvent.click(
      screen.getByRole("button", { name: "Simpan Setoran" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Koneksi terputus",
    );
    expect(screen.getByLabelText("Nominal setoran (Rp)")).toHaveValue(500);
    await userEvent.click(
      screen.getByRole("button", { name: "Simpan Setoran" }),
    );
    await waitFor(() => expect(service.save).toHaveBeenCalledTimes(2));
    expect(service.save.mock.calls[0][0]).toBe("goal-1");
    expect(service.save.mock.calls[0][2]).toEqual({ expectedUid: "alice" });
    expect(service.save.mock.calls[0][1].id).toBe(
      service.save.mock.calls[1][1].id,
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Nominal setoran (Rp)")).toHaveValue(null),
    );
    expect(service.list).toHaveBeenCalledTimes(2);
  });

  it("edits the existing history row rather than creating a second contribution", async () => {
    service.list.mockResolvedValue([
      {
        id: "existing",
        amount: 100,
        contributionDate: "2026-12-05T12:00:00",
        walletId: "cash",
        notes: "Awal",
      },
    ]);
    open();
    await userEvent.click(
      await screen.findByRole("button", { name: /^Edit setoran/ }),
    );
    await userEvent.clear(screen.getByLabelText("Nominal setoran (Rp)"));
    await userEvent.type(screen.getByLabelText("Nominal setoran (Rp)"), "300");
    await userEvent.click(
      screen.getByRole("button", { name: "Simpan Setoran" }),
    );
    await waitFor(() =>
      expect(service.save).toHaveBeenCalledWith(
        "goal-1",
        expect.objectContaining({
          id: "existing",
          amount: "300",
          contributionDate: "2026-12-05",
          walletId: "cash",
        }),
        { expectedUid: "alice" },
      ),
    );
  });

  it("deletes the selected contribution only after confirmation and reloads history", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    service.list.mockResolvedValue([
      {
        id: "existing",
        amount: 100,
        contributionDate: "2026-12-05T12:00:00",
        notes: "",
      },
    ]);
    open();
    await userEvent.click(
      await screen.findByRole("button", { name: /^Hapus setoran/ }),
    );
    await waitFor(() =>
      expect(service.remove).toHaveBeenCalledWith("goal-1", "existing", {
        expectedUid: "alice",
      }),
    );
    expect(window.confirm).toHaveBeenCalledWith(
      expect.stringContaining("Saldo wallet tetap"),
    );
    await waitFor(() => expect(service.list).toHaveBeenCalledTimes(2));
  });
});
