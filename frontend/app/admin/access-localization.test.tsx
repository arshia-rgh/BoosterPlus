import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import type { Locale } from "../i18n/locale";
import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { userSchema } from "../identity/api";
import { UserAccess } from "./user-controls";

it.each<Locale>(["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"])(
  "preserves canonical staff role values and private identity data in %s",
  async (locale) => {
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
    render(
      <MemoryRouter>
        <I18nProvider
          locale={locale}
          resources={await loadResources(locale, ["admin"])}
        >
          <UserAccess user={user} owner refresh={vi.fn(async () => {})} />
        </I18nProvider>
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: user.email })).toBeVisible();
    expect(screen.getByText(/Authored name שלום/)).toBeVisible();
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
    expect(new FormData(form).get("role")).toBe("administrator");
  },
);
