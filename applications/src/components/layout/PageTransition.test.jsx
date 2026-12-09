import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  MemoryRouter,
  useLocation,
  useSearchParams,
  Link,
} from "react-router-dom";
import { PageTransition } from "./PageTransition";
import { MotionProvider } from "@/components/providers/MotionProvider";

const preferences = vi.hoisted(() => ({ reduceMotion: true }));
vi.mock("framer-motion", async (importOriginal) => ({
  ...(await importOriginal()),
  useReducedMotion: () => preferences.reduceMotion,
}));

function FormPage() {
  const { pathname } = useLocation();
  const [, setParams] = useSearchParams();
  return (
    <PageTransition pageKey={`${pathname}:guest`}>
      <label>
        Catatan draft
        <input />
      </label>
      <button onClick={() => setParams({ month: "2026-12" })}>
        Ubah filter
      </button>
      <Link to="/transactions/new">Halaman berikutnya</Link>
    </PageTransition>
  );
}

describe("page motion and form continuity", () => {
  it.each([false, true])(
    "keeps the form and focus when filters change (reduced motion: %s)",
    async (reduceMotion) => {
      preferences.reduceMotion = reduceMotion;
      const user = userEvent.setup();
      render(
        <MotionProvider>
          <MemoryRouter>
            <FormPage />
          </MemoryRouter>
        </MotionProvider>,
      );
      const field = screen.getByRole("textbox", { name: "Catatan draft" });
      await user.type(field, "Catatan belum disimpan");
      await user.click(screen.getByRole("button", { name: "Ubah filter" }));
      expect(screen.getByRole("textbox")).toBe(field);
      expect(field).toHaveValue("Catatan belum disimpan");
      expect(screen.getByRole("button", { name: "Ubah filter" })).toHaveFocus();
      await user.click(
        screen.getByRole("link", { name: "Halaman berikutnya" }),
      );
      expect(screen.getByRole("textbox")).not.toBe(field);
      expect(screen.getByRole("textbox")).toHaveValue("");
    },
  );

  it("shows content immediately without an initial translation or fade for reduced motion", () => {
    preferences.reduceMotion = true;
    render(
      <MotionProvider>
        <PageTransition pageKey="profile">
          <h1>Profil</h1>
        </PageTransition>
      </MotionProvider>,
    );
    const heading = screen.getByRole("heading", { name: "Profil" });
    expect(heading).toBeVisible();
    expect(heading.parentElement).toHaveStyle({ opacity: "1" });
    expect(heading.parentElement.style.transform).not.toMatch(/translate/);
  });
});
