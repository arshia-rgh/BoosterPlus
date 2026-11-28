import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { emptyField } from "./model";
import TimezoneInput, { isTimezoneField } from "./timezone-input";

it("recognises a time zone question by its key or label", () => {
  expect(
    isTimezoneField({ ...emptyField("timezone"), type: "short_text" }),
  ).toBe(true);
  expect(
    isTimezoneField({
      ...emptyField("where"),
      type: "short_text",
      label: "Your time zone",
    }),
  ).toBe(true);
  expect(isTimezoneField({ ...emptyField("note"), type: "short_text" })).toBe(
    false,
  );
});

it("is a named, searchable list filled in with the device zone (R-064)", () => {
  const change = vi.fn();
  render(
    <TimezoneInput id="tz" label="Your timezone" value="" change={change} />,
  );
  const input = screen.getByRole("combobox", { name: "Your timezone" });
  expect(input).toHaveAttribute("list");
  expect(
    document
      .getElementById(input.getAttribute("list") ?? "")
      ?.querySelectorAll("option").length,
  ).toBeGreaterThan(100);
  expect(change).toHaveBeenCalledWith(
    Intl.DateTimeFormat("en-US").resolvedOptions().timeZone,
  );
});

it("keeps a restored or typed zone", () => {
  const change = vi.fn();
  render(
    <TimezoneInput
      id="tz"
      label="Your timezone"
      value="Europe/London"
      change={change}
    />,
  );
  expect(screen.getByRole("combobox")).toHaveValue("Europe/London");
  expect(change).not.toHaveBeenCalled();
});

it("accepts only a real time zone, with an inline error on leaving the field (R-064)", async () => {
  const { isKnownZone, zoneMessage } = await import("./timezone-input");
  expect(isKnownZone("Asia/Tehran")).toBe(true);
  expect(isKnownZone("UTC")).toBe(true);
  expect(isKnownZone("Mars/Olympus")).toBe(false);
  const { fireEvent } = await import("@testing-library/react");
  render(
    <TimezoneInput
      id="tz"
      label="Your timezone"
      value="Mars/Olympus"
      change={vi.fn()}
    />,
  );
  const input = screen.getByRole("combobox", { name: "Your timezone" });
  expect(input).not.toHaveAttribute("aria-invalid");
  fireEvent.blur(input);
  expect(input).toHaveAttribute("aria-invalid", "true");
  expect(input).toHaveAccessibleDescription(zoneMessage);
});
