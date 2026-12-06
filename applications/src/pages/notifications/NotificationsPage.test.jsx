import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { NotificationsPage } from "./NotificationsPage";
const state = vi.hoisted(() => ({ finance: {} }));
vi.mock("@/hooks/useFinance", () => ({ useFinance: () => state.finance }));
beforeEach(() => {
  state.finance = {
    isDemo: false,
    profile: {},
    notifications: [],
    budgets: [],
    goals: [],
    transactions: [],
    canWrite: true,
    isLoading: false,
    markNotificationRead: vi.fn().mockResolvedValue(undefined),
  };
});
afterEach(cleanup);
const open = () =>
  render(
    <MemoryRouter>
      <NotificationsPage />
    </MemoryRouter>,
  );

describe("persisted account notifications", () => {
  it("renders stored content and marks the actual document read", async () => {
    state.finance.notifications = [
      {
        id: "budget-food",
        title: "Makan mendekati batas",
        message: "80% telah terpakai",
        type: "budget:food",
        isRead: false,
        createdAt: "2026-12-05T12:00:00",
      },
    ];
    open();
    expect(
      screen.getByRole("link", { name: "Makan mendekati batas", exact: true }),
    ).toHaveAttribute("href", "/budgets/food/edit");
    expect(screen.getByText("80% telah terpakai")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", {
        name: "Tandai Makan mendekati batas sudah dibaca",
      }),
    );
    await waitFor(() =>
      expect(state.finance.markNotificationRead).toHaveBeenCalledWith(
        "budget-food",
        true,
      ),
    );
  });
  it("does not fabricate account documents from derived budget or goal progress", () => {
    state.finance.goals = [
      { id: "goal", name: "Liburan", target: 100, saved: 100 },
    ];
    open();
    expect(screen.getByText("Belum ada pembaruan")).toBeInTheDocument();
    expect(
      screen.queryByText("Target Liburan tercapai"),
    ).not.toBeInTheDocument();
  });
  it("preserves unread state when saving the read receipt fails", async () => {
    state.finance.notifications = [
      {
        id: "goal-a",
        title: "Tujuan tercapai",
        message: "Target selesai",
        type: "goal:a",
        isRead: false,
      },
    ];
    state.finance.markNotificationRead.mockRejectedValue(
      new Error("Koneksi terputus"),
    );
    open();
    await userEvent.click(
      screen.getByRole("button", {
        name: "Tandai Tujuan tercapai sudah dibaca",
      }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Koneksi terputus",
    );
    expect(screen.getByText("Belum dibaca")).toBeInTheDocument();
    expect(screen.queryByText("Sudah dibaca")).not.toBeInTheDocument();
  });
});
