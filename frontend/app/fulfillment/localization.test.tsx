import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import type { Locale } from "../i18n/locale";
import TimeInput from "./time-input";
import { localInput } from "./calendar-model";
import { windowIssues } from "./validation";
import { forecastReason } from "./forecast";

it.each<Locale>(["en", "ar", "fr", "id", "ja", "zh-Hans", "ru"])(
  "preserves canonical schedule values and validation paths in %s",
  async (locale) => {
    const resources = await loadResources(locale, ["fulfillment"]);
    const t = createTranslator(locale, resources, "fulfillment");
    const change = vi.fn();
    const value = {
      local: "2026-11-01T01:30",
      zone: "America/New_York",
      occurrence: "first" as const,
    };
    render(
      <I18nProvider locale={locale} resources={resources}>
        <TimeInput
          name="windows.0.start"
          label="Authored label שלום"
          split
          value={value}
          change={change}
        />
      </I18nProvider>,
    );
    fireEvent.change(
      screen.getByLabelText(
        t("sentences.date", { label: "Authored label שלום" }).replace(
          /\s+/g,
          " ",
        ),
      ),
      { target: { value: "2026-11-02" } },
    );
    expect(change).toHaveBeenLastCalledWith({
      ...value,
      local: "2026-11-02T01:30",
    });
    fireEvent.change(
      screen.getByLabelText(
        t("sentences.time", { label: "Authored label שלום" }).replace(
          /\s+/g,
          " ",
        ),
      ),
      { target: { value: "02:45" } },
    );
    expect(change).toHaveBeenLastCalledWith({
      ...value,
      local: "2026-11-01T02:45",
    });
    fireEvent.change(screen.getByRole("combobox"), {
      target: { value: "second" },
    });
    expect(change).toHaveBeenLastCalledWith({ ...value, occurrence: "second" });
    expect(localInput("2026-11-01T05:30:00Z", "America/New_York")).toBe(
      "2026-11-01T01:30",
    );
    const issues = windowIssues(
      { ...value, local: "invalid" },
      value,
      "windows.0.",
      true,
      t,
    );
    expect(issues.map((issue) => issue.path)).toEqual([
      "windows.0.start.date",
      "windows.0.start.time",
    ]);
    expect(forecastReason("Authored operational note שלום", t)).toBe(
      "Authored operational note שלום",
    );
    if (locale !== "en")
      expect(
        forecastReason(
          "The customer has not added all the required order details yet.",
          t,
        ),
      ).not.toBe(
        "The customer has not added all the required order details yet.",
      );
  },
);
