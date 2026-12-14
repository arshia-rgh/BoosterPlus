import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import type { Locale } from "../i18n/locale";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { command, userSchema } from "../identity/api";
import { ChangeRoleDialog } from "./user-controls";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  command: vi.fn(),
}));
const show = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.open = true;
    },
  });
});
afterAll(() => {
  if (show)
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", show);
});
afterEach(() => vi.clearAllMocks());

it.each<Locale>(["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"])(
  "preserves canonical staff role values and private identity data in %s",
  async (locale) => {
    vi.mocked(command).mockResolvedValue(undefined);
    const refresh = vi.fn(async () => {});
    const user = userSchema.parse({
      id: "private-reference",
      portal: "admin",
      email: "staff@example.test",
      display_name: "Authored name שלום",
      staff_alias: "Guide",
      role: "owner",
      suspended: false,
      mfa_enabled: true,
      notify_updates: true,
      email_verified: true,
      deleted: false,
    });
    const resources = await loadResources(locale, ["admin"]);
    render(
      <MemoryRouter>
        <I18nProvider locale={locale} resources={resources}>
          <ChangeRoleDialog
            user={user}
            missing="Missing"
            onClose={vi.fn()}
            refresh={refresh}
          />
        </I18nProvider>
      </MemoryRouter>,
    );
    // Authored names and identifiers are shown as written, never translated.
    expect(screen.getByText(/Authored name שלום/)).toBeVisible();
    expect(screen.getByText("private-reference")).toBeVisible();
    const select = screen.getByRole("combobox");
    expect(select).toHaveValue("owner");
    expect(screen.getByRole("option", { selected: true })).toHaveAccessibleName(
      new Map<Locale, string>([
        ["en", "Owner"],
        ["ar", "المالك"],
        ["fr", "Propriétaire"],
        ["id", "Pemilik"],
        ["ja", "オーナー"],
        ["zh-Hans", "所有者"],
        ["ru", "Владелец"],
      ]).get(locale),
    );
    fireEvent.change(select, { target: { value: "administrator" } });
    expect(select).toHaveValue("administrator");
    const form = select.closest("form");
    if (!form) throw new Error("Role form missing");
    const submit = form.querySelector('button[type="submit"]');
    if (locale !== "en")
      expect(submit).not.toHaveTextContent(
        "Apply this role and revoke their sessions",
      );
    fireEvent.submit(form);
    // The canonical role value is sent, whatever the label's language.
    await waitFor(() => {
      expect(command).toHaveBeenCalledExactlyOnceWith(
        "/admin/users/private-reference/role",
        { role: "administrator" },
      );
    });
    await waitFor(() => {
      expect(refresh).toHaveBeenCalledOnce();
    });
  },
);
