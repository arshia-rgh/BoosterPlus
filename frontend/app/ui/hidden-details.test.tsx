import "../../tests/dialog";
import { readFileSync } from "node:fs";
import { useState } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { expect, it } from "vitest";
import { pageClearedEvent } from "../identity/portal";
import { HiddenDetails } from "./hidden-details";
import { Dialog } from "./primitives/dialog";

function Page() {
  const [failed, setFailed] = useState(false);
  return (
    <main id="main">
      <h1 tabIndex={-1}>Account listing</h1>
      {failed ? (
        <HiddenDetails
          error={new TypeError("Failed to fetch")}
          reload={() => {
            setFailed(false);
          }}
          busy={false}
        >
          The listing is hidden.
        </HiddenDetails>
      ) : (
        <button
          onClick={() => {
            setFailed(true);
          }}
        >
          Refresh
        </button>
      )}
    </main>
  );
}

it("never drops keyboard focus to the page (#919)", async () => {
  render(<Page />);
  const refresh = screen.getByRole("button", { name: "Refresh" });
  refresh.focus();
  fireEvent.click(refresh);
  expect(screen.getByRole("alert")).toHaveFocus();
  const retry = screen.getByRole("button", { name: "Try again" });
  retry.focus();
  fireEvent.click(retry);
  await waitFor(() => {
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });
});

// A browser takes focus from a button that is disabled while it refreshes.
it("takes the focus that the refresh dropped, and none that is in use", () => {
  const notice = (
    <HiddenDetails error={null} reload={() => {}} busy={false}>
      Hidden.
    </HiddenDetails>
  );
  const first = render(notice);
  expect(screen.getByRole("alert")).toHaveFocus();
  first.unmount();
  render(<input aria-label="Find a module" />);
  screen.getByRole("textbox").focus();
  render(notice);
  expect(screen.getByRole("textbox")).toHaveFocus();
});

it("takes the focus once an open window has stepped aside, and gives it back (#970)", () => {
  function Record({ failed = false }) {
    return (
      <>
        {failed && (
          <HiddenDetails error={null} reload={() => {}} busy={false}>
            Hidden.
          </HiddenDetails>
        )}
        <section hidden={failed}>
          <Dialog title="Form" suspended={failed} returnFocus>
            <input aria-label="Answer" />
          </Dialog>
        </section>
      </>
    );
  }
  const page = render(<Record />);
  screen.getByLabelText("Answer").focus();
  page.rerender(<Record failed />);
  expect(screen.getByRole("alert")).toHaveFocus();
  page.rerender(<Record />);
  expect(screen.getByLabelText("Answer")).toHaveFocus();
});

it("leaves the focus to the reason when the page itself closes (#907)", async () => {
  render(<Page />);
  fireEvent.click(screen.getByRole("button", { name: "Refresh" }));
  const retry = screen.getByRole("button", { name: "Try again" });
  retry.focus();
  window.dispatchEvent(new Event(pageClearedEvent));
  fireEvent.click(retry);
  await act(async () => {
    await Promise.resolve();
  });
  expect(document.body).toHaveFocus();
});

const read = (file: string) =>
  // eslint-disable-next-line security/detect-non-literal-fs-filename -- constant paths below
  readFileSync(`app/${file}`, "utf8").replace(/\s+/g, " ");

it.each([
  // One notice on a phone, and nothing of the site content card.
  [
    "admin/shell.css",
    ".admin-body:has(.hidden-details) .admin-small-screen { display: none; }",
  ],
  [
    "site/content-editor.css",
    ".content-editor:has(+ div > .hidden-details) { display: none; }",
  ],
  // The page's gap is the only space above the notice.
  [
    "admin/staff-page.css",
    ":is(.staff-page, .staff-page > *) > .hidden-details > .ui-region-error { margin-block: 0; }",
  ],
  [
    "admin/staff-page.css",
    ".staff-page:has(.hidden-details) + .staff-page { margin-block-start: var(--space-6); }",
  ],
  [
    "fulfillment/pro-work.css",
    ":is(.work-page, .work-page > .hidden-details) > .ui-region-error { margin-block: 0; }",
  ],
  [
    "orders/order-workspace.css",
    ".page-heading:has(~ .hidden-details), .page-heading:has(~ * > .hidden-details) { & h1 { min-block-size: auto; }",
  ],
  ["orders/order-workspace.css", "& > * > :empty { display: none; }"],
  [
    "orders/order-workspace.css",
    ".record-heading:has(~ .hidden-details) { margin-block-end: var(--space-6); padding: 0; border: 0; & h1 { margin-block-end: 0; } }",
  ],
  // The same size of words and button on every page.
  [
    "ui/hidden-details.css",
    "@layer features { .hidden-details > .ui-region-error > p { font-size: var(--fs-control); } .hidden-details > .ui-region-error > .btn { font: 500 var(--fs-small) / 1.2 var(--font-sans); } }",
  ],
])("keeps only the title and the notice in %s", (file, rule) => {
  expect(read(file)).toContain(rule);
});
