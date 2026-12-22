import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { post } from "../identity/api";
import { DataExport } from "./pages";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
afterEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});
it.each(SUPPORTED_LOCALES)(
  "retains the data category and exact JSON export across a switch to %s",
  async (locale) => {
    const resources = await loadResources(locale, ["privacy", "ui", "common"]);
    const page = {
      section: "wallet_entries",
      records: [
        {
          id: "private-record",
          amount_minor: "9999999999999999",
          note: "My own note ملاحظتي",
        },
      ],
      next: "",
      audit_id: "audit-exact",
      observed_at: "2026-11-14T00:00:00Z",
    };
    vi.mocked(post).mockResolvedValueOnce(page);
    let captured: Blob | undefined;
    vi.spyOn(URL, "createObjectURL").mockImplementation((blob) => {
      captured = blob as Blob;
      return "blob:local-export";
    });
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(
      () => undefined,
    );
    const view = render(
      <I18nProvider locale="en" resources={resources}>
        <DataExport />
      </I18nProvider>,
    );
    const select = screen.getByRole("combobox");
    fireEvent.change(select, { target: { value: "wallet_entries" } });
    view.rerender(
      <I18nProvider locale={locale} resources={resources}>
        <DataExport />
      </I18nProvider>,
    );
    expect(screen.getByRole("combobox")).toBe(select);
    expect(select).toHaveValue("wallet_entries");
    fireEvent.click(screen.getByRole("button"));
    await waitFor(() => {
      expect(post).toHaveBeenCalledWith(
        "/privacy/export",
        { section: "wallet_entries", after: "" },
        expect.anything(),
      );
    });
    if (!captured) throw new Error("Missing export blob");
    const exported = captured;
    const contents = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") resolve(reader.result);
        else reject(new Error("Expected exported text"));
      };
      reader.onerror = reject;
      reader.readAsText(exported);
    });
    expect(contents).toBe(JSON.stringify(page, null, 2) + "\n");
  },
);

// One primary per view: the booster wallet's Withdraw holds it (#636).
// The Privacy board draws Download secondary with its icon; on the booster
// wallet Withdraw is the view's one primary (#636).
it("draws the export submit secondary, with its icon only on the customer page", async () => {
  const resources = await loadResources("en", ["privacy", "ui", "common"]);
  const view = render(
    <I18nProvider locale="en" resources={resources}>
      <DataExport />
    </I18nProvider>,
  );
  expect(screen.getByRole("button")).toHaveAttribute(
    "data-variant",
    "secondary",
  );
  expect(screen.getByRole("button").querySelector("svg.icon")).not.toBeNull();
  view.rerender(
    <I18nProvider locale="en" resources={resources}>
      <DataExport booster />
    </I18nProvider>,
  );
  expect(screen.getByRole("button")).toHaveAttribute(
    "data-variant",
    "secondary",
  );
  expect(screen.getByRole("button").querySelector("svg.icon")).toBeNull();
});
