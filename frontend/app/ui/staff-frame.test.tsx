import "../../tests/dialog";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { StaffFrame } from "./staff-frame";

afterEach(() => {
  vi.unstubAllGlobals();
});

function stubDesktop(desktop: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: query === "(min-width: 1024px)" ? desktop : false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  );
}

function frame(path = "/admin/orders") {
  return render(frameElement(path));
}

function frameElement(path: string) {
  return (
    <MemoryRouter initialEntries={[path]}>
      <StaffFrame
        home="/admin"
        pill="Admin"
        navLabel="Admin navigation"
        groups={[
          {
            label: "Work",
            links: [
              {
                to: "/admin",
                label: "Overview",
                icon: "house",
                current: path === "/admin",
              },
              {
                to: "/admin/orders",
                label: "Orders",
                icon: "list",
                current: path === "/admin/orders",
              },
            ],
          },
        ]}
        tools={<button type="button">Tools</button>}
        person="Guide · Owner"
        foot={<p>Foot</p>}
      >
        <main>Page</main>
      </StaffFrame>
    </MemoryRouter>
  );
}

it("marks the current link in the side menu, with the pill, person and foot", () => {
  stubDesktop(true);
  const { container } = frame();
  const nav = screen.getByRole("navigation", { name: "Admin navigation" });
  expect(within(nav).getByRole("link", { name: "Orders" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(
    within(nav).getByRole("link", { name: "Overview" }),
  ).not.toHaveAttribute("aria-current");
  expect(nav.querySelector(".side-h")).toHaveTextContent("Work");
  const aside = container.querySelector(".staff-aside");
  expect(aside?.querySelector(".staff-pill")).toHaveTextContent("Admin");
  expect(aside?.querySelector(".staff-brand")).toHaveAttribute(
    "href",
    "/admin",
  );
  expect(aside).toHaveTextContent("Foot");
  expect(container.querySelector(".staff-person")).toHaveTextContent(
    "Guide · Owner",
  );
  expect(container.querySelector(".staff-main")).toContainElement(
    screen.getByRole("main"),
  );
  // From 1024 the sheet never opens.
  const opener = screen.getByRole("button", { name: "Open navigation" });
  fireEvent.click(opener);
  expect(opener).toHaveAttribute("aria-expanded", "false");
  expect(container.querySelector("dialog.staff-sheet")).not.toHaveAttribute(
    "open",
  );
});

it("opens the navigation sheet below 1024 and closes it from its Close button and Escape", () => {
  stubDesktop(false);
  const { container } = frame();
  const opener = screen.getByRole("button", { name: "Open navigation" });
  expect(opener).toHaveAttribute("aria-haspopup", "dialog");
  expect(opener).toHaveAttribute("aria-expanded", "false");
  opener.focus();
  fireEvent.click(opener);
  expect(opener).toHaveAttribute("aria-expanded", "true");
  const sheet = screen.getByRole("dialog", { name: "Admin navigation" });
  expect(sheet).toHaveClass("staff-sheet");
  expect(sheet).toHaveAttribute("open");
  // Focus moves to the current link in the sheet's copy of the list.
  const current = within(sheet).getByRole("link", { name: "Orders" });
  expect(current).toHaveAttribute("aria-current", "page");
  expect(current).toHaveFocus();
  expect(sheet.querySelector(".staff-pill")).toHaveTextContent("Admin");
  expect(sheet).toHaveTextContent("Foot");
  fireEvent.click(
    within(sheet).getByRole("button", { name: "Close navigation" }),
  );
  expect(opener).toHaveAttribute("aria-expanded", "false");
  expect(sheet).not.toHaveAttribute("open");
  expect(opener).toHaveFocus();
  // Escape (the dialog's cancel event) closes it too.
  fireEvent.click(opener);
  expect(sheet).toHaveAttribute("open");
  fireEvent(sheet, new Event("cancel", { cancelable: true }));
  expect(opener).toHaveAttribute("aria-expanded", "false");
  expect(sheet).not.toHaveAttribute("open");
  expect(container.querySelector(".staff-sheet-body")).toBeNull();
});

it("closes the navigation sheet when the route changes", () => {
  stubDesktop(false);
  frame();
  const opener = screen.getByRole("button", { name: "Open navigation" });
  fireEvent.click(opener);
  const sheet = screen.getByRole("dialog", { name: "Admin navigation" });
  fireEvent.click(within(sheet).getByRole("link", { name: "Overview" }));
  expect(opener).toHaveAttribute("aria-expanded", "false");
  expect(sheet).not.toHaveAttribute("open");
});

it("closes the navigation sheet on a link press even when the route stays (a held or same-page navigation)", () => {
  stubDesktop(false);
  frame();
  const opener = screen.getByRole("button", { name: "Open navigation" });
  fireEvent.click(opener);
  const sheet = screen.getByRole("dialog", { name: "Admin navigation" });
  // The current page: no route change, as when a "discard changes?" prompt
  // holds the navigation; the sheet must not stay over that prompt.
  fireEvent.click(within(sheet).getByRole("link", { name: "Orders" }));
  expect(opener).toHaveAttribute("aria-expanded", "false");
  expect(sheet).not.toHaveAttribute("open");
});

it("does not reopen the navigation sheet after the screen widens to 1024 and narrows again", () => {
  stubDesktop(false);
  const ui = frame();
  fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
  stubDesktop(true);
  ui.rerender(frameElement("/admin/orders"));
  stubDesktop(false);
  ui.rerender(frameElement("/admin/orders"));
  expect(
    screen.getByRole("button", { name: "Open navigation" }),
  ).toHaveAttribute("aria-expanded", "false");
});
