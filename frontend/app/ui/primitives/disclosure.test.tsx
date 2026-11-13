import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { Disclosure } from "./disclosure";

it("toggles its region from a named button", () => {
  render(
    <Disclosure summary="How long does a boost take?" headingLevel={3}>
      <p>Most climbs finish within the estimate shown.</p>
    </Disclosure>,
  );
  const button = screen.getByRole("button", {
    name: "How long does a boost take?",
  });
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(
    screen.getByRole("heading", {
      level: 3,
      name: "How long does a boost take?",
    }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("region")).toBeNull();
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(
    screen.getByRole("region", { name: "How long does a boost take?" }),
  ).toHaveTextContent("Most climbs finish");
});

it("reports toggles and follows a controlled open state", () => {
  const seen: boolean[] = [];
  const { rerender } = render(
    <Disclosure summary="Settings" open={false} onToggle={(o) => seen.push(o)}>
      <p>Markup</p>
    </Disclosure>,
  );
  const button = screen.getByRole("button", { name: "Settings" });
  fireEvent.click(button);
  // Controlled: the click reports but does not open by itself.
  expect(seen).toEqual([true]);
  expect(button).toHaveAttribute("aria-expanded", "false");
  rerender(
    <Disclosure summary="Settings" open onToggle={(o) => seen.push(o)}>
      <p>Markup</p>
    </Disclosure>,
  );
  expect(button).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByRole("region", { name: "Settings" })).toBeVisible();
});

it("keeps actions outside the trigger button and passes root attributes", () => {
  render(
    <Disclosure
      summary="Withdrawals"
      actions={<button type="button">Refresh</button>}
      data-section="withdrawals"
      id="withdrawals"
    >
      <p>None yet</p>
    </Disclosure>,
  );
  const trigger = screen.getByRole("button", { name: "Withdrawals" });
  const refresh = screen.getByRole("button", { name: "Refresh" });
  expect(trigger.contains(refresh)).toBe(false);
  const root = trigger.closest(".disclosure");
  expect(root).toHaveAttribute("data-section", "withdrawals");
  expect(root).toHaveAttribute("id", "withdrawals");
  expect(root).not.toHaveAttribute("data-open");
  fireEvent.click(trigger);
  expect(root).toHaveAttribute("data-open");
});

it("stays open and says so when locked", () => {
  render(
    <Disclosure summary="Receipt (optional)" locked>
      <p>Uploading…</p>
    </Disclosure>,
  );
  const trigger = screen.getByRole("button", { name: "Receipt (optional)" });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(trigger).toHaveAttribute("aria-disabled", "true");
  expect(trigger).toHaveAccessibleName("Receipt (optional)");
  expect(trigger).toHaveAccessibleDescription(
    "Kept open while it shows something you need.",
  );
  fireEvent.click(trigger);
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("Uploading…")).toBeVisible();
});
