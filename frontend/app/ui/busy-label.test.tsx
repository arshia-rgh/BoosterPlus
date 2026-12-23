import { readdirSync, readFileSync } from "node:fs";
import { fireEvent, render, screen } from "@testing-library/react";
import ts from "typescript";
import { expect, it, vi } from "vitest";
import { Action } from "../catalog/controls";
import { Button } from "./primitives";
import { RetryButton } from "./retry-button";

it("keeps a busy Action's size, name and focus, and ignores presses", () => {
  const press = vi.fn();
  const view = (busy: boolean) => (
    <Action busy={busy} busyLabel="Saving…" onClick={press}>
      Save settings
    </Action>
  );
  const { rerender } = render(view(false));
  const button = screen.getByRole("button", { name: "Save settings" });
  // Both labels are always there, in one grid cell, so the size stays.
  expect(button).toHaveClass("ui-button");
  expect(button).toHaveTextContent("Save settingsSaving…");
  button.focus();
  rerender(view(true));
  expect(screen.getByRole("button", { name: "Saving…" })).toBe(button);
  expect(button).toHaveFocus();
  expect(button).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(button);
  expect(press).not.toHaveBeenCalled();
});

// Security review: a held Enter pressed Pause again as soon as it had saved.
it("treats a held Enter as one press on a button that saves", () => {
  // fireEvent returns false once the browser's own press is cancelled.
  const enter = (name: string, repeat: boolean) =>
    fireEvent.keyDown(screen.getByRole("button", { name }), {
      key: "Enter",
      repeat,
    });
  const view = (busy: boolean) => (
    <>
      <Button busy={busy}>Pause</Button>
      <Action busy={busy} onClick={vi.fn()}>
        Save
      </Action>
      <RetryButton busy={busy} deadline={undefined} onRetry={vi.fn()}>
        Retry
      </RetryButton>
      <Action onClick={vi.fn()}>Move up</Action>
    </>
  );
  const { rerender } = render(view(true));
  rerender(view(false));
  for (const name of ["Pause", "Save", "Retry"]) {
    expect(enter(name, true)).toBe(false);
    // Letting go and pressing again still works.
    expect(enter(name, false)).toBe(true);
  }
  expect(enter("Move up", true)).toBe(true);
});

/** Pages that batch 4 rebuilds (#562, #563, #571, #572): fixed there. Shrink only. */
const rebuilt = [
  "news/error.tsx",
  "news/list.tsx",
  "resale/agreement-template.tsx",
  "resale/inventory.tsx",
  "resale/listing-preview.tsx",
  "resale/market.tsx",
  "resale/ownership.tsx",
  "resale/seller-settlement.tsx",
  "resale/wanted-admin.tsx",
  "reviews/pages.tsx",
];

/**
 * Each button from its opening to its closing tag. Parsing whole pages took 7 s
 * in CI, where coverage slows the parser (#912). Every opening tag starts its
 * own piece, so a self-closing button hides nothing after it.
 */
const buttons = /(?=(<([\w.$-]*button|Action)\b[^]*?<\/\2\s*>))/gi;

/** Buttons whose words turn into "Saving…" by hand change size (#865). */
const swapsLabel = (page: string) =>
  [...page.matchAll(buttons)].some(
    ([, button = ""]) => /…"|busy/.test(button) && swaps(button),
  );

function swaps(source: string) {
  const file = ts.createSourceFile(
    "a.tsx",
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  let found = false;
  const visit = (node: ts.Node) => {
    if (
      ts.isJsxElement(node) &&
      /button$|^Action$/i.test(node.openingElement.tagName.getText(file))
    )
      for (const child of node.children)
        if (
          ts.isJsxExpression(child) &&
          child.expression &&
          ts.isConditionalExpression(child.expression) &&
          (/…"/.test(child.expression.getText(file)) ||
            child.expression.condition.getText(file) === "busy")
        )
          found = true;
    ts.forEachChild(node, visit);
  };
  visit(file);
  return found;
}

it("lets no button swap its own busy words", () => {
  expect(
    swapsLabel('<button>{busy ? t("a", { d: "Saving…" }) : "Save"}</button>'),
  ).toBe(true);
  expect(swapsLabel("<button>{busy ? saving : save}</button>")).toBe(true);
  expect(
    swapsLabel("<><Button /><p>Hi</p><Button>{busy ? a : b}</Button></>"),
  ).toBe(true);
  expect(swapsLabel('<Button busyLabel="Saving…">Save</Button>')).toBe(false);
  expect(
    readdirSync("app", { recursive: true, encoding: "utf8" })
      .filter((path) => /(?<!\.test)\.tsx$/.test(path))
      // eslint-disable-next-line security/detect-non-literal-fs-filename -- Repository sources listed above.
      .filter((path) => swapsLabel(readFileSync("app/" + path, "utf8")))
      .sort(),
  ).toEqual(rebuilt);
});
