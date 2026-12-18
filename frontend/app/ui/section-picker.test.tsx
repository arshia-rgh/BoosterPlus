import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { SectionPicker } from "./section-picker";

const items = [
  { to: "/payments", label: "Payments", current: false },
  { to: "/withdrawals", label: "Withdrawals", current: true },
  { to: "/deposits", label: "Deposits", current: false },
];

function show(list = items) {
  return render(
    <MemoryRouter>
      <SectionPicker label="Finance section" items={list} className="fin" />
    </MemoryRouter>,
  );
}

it("is one labelled field naming the current section, over a popover of real links", () => {
  const { container } = show();
  const field = screen.getByRole("button", {
    name: "Finance section Withdrawals",
  });
  const list = container.querySelector<HTMLElement>("[popover]");
  expect(list).not.toBeNull();
  expect(field).toHaveAttribute("popovertarget", list?.id);
  expect(container.firstElementChild).toHaveClass("section-picker", "fin");
  // The whole picker is one landmark, so its label and field are inside a
  // landmark too (axe region, card #586).
  const nav = screen.getByRole("navigation", { name: "Finance section" });
  expect(nav).toBe(container.firstElementChild);
  expect(nav).toContainElement(field);
  expect(screen.getAllByRole("navigation", { hidden: true })).toHaveLength(1);
  // The list is a closed popover until the field opens it.
  const links = within(list as HTMLElement).getAllByRole("link", {
    hidden: true,
  });
  expect(
    links.map((link) => [link.textContent, link.getAttribute("href")]),
  ).toEqual([
    ["Payments", "/payments"],
    ["Withdrawals", "/withdrawals"],
    ["Deposits", "/deposits"],
  ]);
  expect(links.map((link) => link.getAttribute("aria-current"))).toEqual([
    null,
    "page",
    null,
  ]);
});

it("names the section itself when no item is current", () => {
  show(items.map((item) => ({ ...item, current: false })));
  expect(
    screen.getByRole("button", { name: "Finance section Finance section" }),
  ).toBeInTheDocument();
  expect(
    screen
      .getAllByRole("link", { hidden: true })
      .some((link) => link.hasAttribute("aria-current")),
  ).toBe(false);
});

it("places the open list under its field in page coordinates, so it scrolls with it", () => {
  const { container } = render(
    <MemoryRouter>
      <SectionPicker
        label="Account section"
        items={[{ to: "/account", label: "Overview", current: true }]}
      />
    </MemoryRouter>,
  );
  const field = container.querySelector(".section-picker-field") as HTMLElement;
  const list = container.querySelector(".section-picker-list") as HTMLElement;
  field.getBoundingClientRect = () =>
    ({ top: 100, bottom: 148, left: 16, width: 358 }) as DOMRect;
  vi.spyOn(window, "scrollY", "get").mockReturnValue(500);
  list.dispatchEvent(Object.assign(new Event("toggle"), { newState: "open" }));
  expect(list.style.getPropertyValue("--pick-top")).toBe("652px");
  expect(list.style.getPropertyValue("--pick-left")).toBe("16px");
  expect(list.style.getPropertyValue("--pick-width")).toBe("358px");
});
