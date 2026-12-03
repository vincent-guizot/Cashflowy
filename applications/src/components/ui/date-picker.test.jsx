import { createRef, useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DatePicker, MonthPicker } from "./date-picker";

function localDate(value = new Date()) {
  return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, "0")}-${String(value.getDate()).padStart(2, "0")}`;
}

function PickerHarness({
  kind = "date",
  initial = "",
  onChange = () => {},
  ...props
}) {
  const [value, setValue] = useState(initial);
  const Picker = kind === "month" ? MonthPicker : DatePicker;
  return (
    <>
      <Picker
        {...props}
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
      <output data-testid="selected-value">{value || "kosong"}</output>
    </>
  );
}

describe("MonthPicker", () => {
  it("navigates years and applies a month directly, then restores trigger focus", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(<PickerHarness kind="month" initial="2026-12" onChange={changed} />);
    const trigger = screen.getByRole("button", {
      name: "Pilih bulan",
      exact: true,
    });
    expect(trigger).toHaveTextContent(/Des(?:ember)? 2026/);
    await user.click(trigger);
    const picker = await screen.findByRole("dialog", { name: "Pilih periode" });
    expect(
      within(picker).getByRole("button", { name: "Desember", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await user.click(
      within(picker).getByRole("button", { name: "Tahun berikutnya" }),
    );
    await user.click(
      within(picker).getByRole("button", { name: "Februari", exact: true }),
    );
    expect(changed).toHaveBeenLastCalledWith("2027-02");
    expect(screen.getByTestId("selected-value")).toHaveTextContent("2027-02");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
  });

  it("offers the current month without requiring year navigation", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(<PickerHarness kind="month" initial="2020-01" onChange={changed} />);
    await user.click(
      screen.getByRole("button", { name: "Pilih bulan", exact: true }),
    );
    await user.click(
      await screen.findByRole("button", { name: "Bulan ini", exact: true }),
    );
    expect(changed).toHaveBeenLastCalledWith(localDate().slice(0, 7));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("prevents selecting months outside an allowed period", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(
      <PickerHarness
        kind="month"
        initial="2026-06"
        min="2026-03"
        max="2026-08"
        onChange={changed}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Pilih bulan", exact: true }),
    );
    const picker = await screen.findByRole("dialog", { name: "Pilih periode" });
    expect(
      within(picker).getByRole("button", { name: "Februari", exact: true }),
    ).toBeDisabled();
    expect(
      within(picker).getByRole("button", { name: "September", exact: true }),
    ).toBeDisabled();
    await user.click(
      within(picker).getByRole("button", { name: "Juli", exact: true }),
    );
    expect(changed).toHaveBeenLastCalledWith("2026-07");
  });
});

describe("DatePicker", () => {
  it("applies a calendar day as a local date string and closes the calendar", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(<PickerHarness initial="2026-12-03" onChange={changed} />);
    await user.click(
      screen.getByRole("button", { name: "Pilih tanggal", exact: true }),
    );
    const picker = await screen.findByRole("dialog", { name: "Pilih tanggal" });
    await user.click(
      within(picker).getByRole("button", { name: /^5 Desember 2026/ }),
    );
    expect(changed).toHaveBeenLastCalledWith("2026-12-05");
    expect(screen.getByTestId("selected-value")).toHaveTextContent(
      "2026-12-05",
    );
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("supports the today shortcut and clearing an optional date", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(<PickerHarness initial="2026-12-03" clearable onChange={changed} />);
    const trigger = screen.getByRole("button", {
      name: "Pilih tanggal",
      exact: true,
    });
    await user.click(trigger);
    await user.click(
      await screen.findByRole("button", { name: "Hari ini", exact: true }),
    );
    expect(changed).toHaveBeenLastCalledWith(localDate());
    await user.click(trigger);
    await user.click(
      await screen.findByRole("button", { name: "Kosongkan", exact: true }),
    );
    expect(changed).toHaveBeenLastCalledWith("");
    expect(screen.getByTestId("selected-value")).toHaveTextContent("kosong");
  });

  it("disables out-of-range calendar days", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(
      <PickerHarness
        initial="2026-12-03"
        min="2026-12-03"
        max="2026-12-05"
        onChange={changed}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Pilih tanggal", exact: true }),
    );
    const picker = await screen.findByRole("dialog", { name: "Pilih tanggal" });
    expect(
      within(picker).getByRole("button", { name: /^2 Desember 2026/ }),
    ).toBeDisabled();
    expect(
      within(picker).getByRole("button", { name: /^6 Desember 2026/ }),
    ).toBeDisabled();
    expect(changed).not.toHaveBeenCalled();
  });

  it("disables quick choices that fall outside a future date range", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    const nextYear = new Date().getFullYear() + 1;
    render(
      <PickerHarness
        initial={`${nextYear}-01-01`}
        min={`${nextYear}-01-01`}
        max={`${nextYear}-01-05`}
        onChange={changed}
      />,
    );
    await user.click(
      screen.getByRole("button", { name: "Pilih tanggal", exact: true }),
    );
    const picker = await screen.findByRole("dialog", { name: "Pilih tanggal" });
    expect(
      within(picker).getByRole("button", { name: "Hari ini", exact: true }),
    ).toBeDisabled();
    expect(
      within(picker).getByRole("button", { name: "Kemarin", exact: true }),
    ).toBeDisabled();
    expect(changed).not.toHaveBeenCalled();
  });

  it("forwards a form ref to the visible trigger so validation can focus it", () => {
    const ref = createRef();
    render(<DatePicker value="2026-12-03" onChange={() => {}} ref={ref} />);
    expect(ref.current).toBe(
      screen.getByRole("button", { name: "Pilih tanggal", exact: true }),
    );
  });

  it("closes with Escape without changing the value and returns focus", async () => {
    const user = userEvent.setup();
    const changed = vi.fn();
    render(<PickerHarness initial="2026-12-03" onChange={changed} />);
    const trigger = screen.getByRole("button", {
      name: "Pilih tanggal",
      exact: true,
    });
    await user.click(trigger);
    await screen.findByRole("dialog", { name: "Pilih tanggal" });
    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(changed).not.toHaveBeenCalled();
    expect(screen.getByTestId("selected-value")).toHaveTextContent(
      "2026-12-03",
    );
  });

  it("keeps disabled fields unavailable", async () => {
    const user = userEvent.setup();
    render(<PickerHarness initial="2026-12-03" disabled />);
    const trigger = screen.getByRole("button", {
      name: "Pilih tanggal",
      exact: true,
    });
    expect(trigger).toBeDisabled();
    await user.click(trigger);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
