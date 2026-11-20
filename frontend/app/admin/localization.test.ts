import { expect, it } from "vitest";
import { createTranslator, loadResources } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import {
  adminBreadcrumbs,
  currentModule,
  searchModules,
  visibleGroups,
} from "./modules";

it.each<Locale>(["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"])(
  "localizes staff navigation without changing authority or destinations in %s",
  async (locale) => {
    const t = createTranslator(
      locale,
      await loadResources(locale, ["admin"]),
      "admin",
    );
    const groups = visibleGroups(false, t);
    const modules = groups.flatMap((group) => group.modules);
    expect(modules.map((module) => module.href)).toEqual(
      visibleGroups(false).flatMap((group) =>
        group.modules.map((module) => module.href),
      ),
    );
    expect(modules.some((module) => module.href === "/admin/privacy")).toBe(
      false,
    );
    const orders = currentModule("/admin/orders/private-reference", t);
    expect(orders).toBeDefined();
    if (!orders) throw new Error("Orders module must exist");
    expect(
      searchModules(orders.label, false, t).map((module) => module.href),
    ).toContain("/admin/orders");
    const crumbs = adminBreadcrumbs(
      "/admin/orders/private-reference",
      "Authored order שלום",
      undefined,
      t,
    );
    expect(crumbs.at(-1)?.label).toBe("Authored order שלום");
    expect(crumbs[1]).toEqual({ label: orders.label, href: "/admin/orders" });
    expect(searchModules("privacy", false, t)).toEqual([]);
    if (locale !== "en") expect(orders.label).not.toBe("Orders");
  },
);
