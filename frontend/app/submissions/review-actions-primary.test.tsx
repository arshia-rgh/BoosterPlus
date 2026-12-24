import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import { post } from "../identity/api";
import type { Submission } from "./model";
import { ReviewDecision } from "./admin-record";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));

const value: Submission = {
  submission: {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    version: 2,
    title: "Mythic account",
    game: "Mobile Legends",
    slug: "mobile-legends",
    state: "submitted",
    created_at: "2026-10-29T00:00:00Z",
    updated_at: "2026-10-29T00:00:00Z",
  },
  offer: {
    id: "release",
    game_id: "game",
    slug: "mobile-legends",
    version: 1,
    configuration: emptyConfiguration("Mobile Legends"),
    paused: false,
    created_at: "2026-10-29T00:00:00Z",
  },
  answers: {},
  ownership_notes: "",
  ownership_declared: false,
  ownership_statement: "authority",
  note: "",
  conversation_id: "thread",
  media: [],
};

// JSDOM has no showModal.
const original = Object.getOwnPropertyDescriptor(
  HTMLDialogElement.prototype,
  "showModal",
);
beforeEach(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
});
afterEach(() => {
  vi.mocked(post).mockReset();
  if (original)
    Object.defineProperty(HTMLDialogElement.prototype, "showModal", original);
  else Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
});

function mount() {
  return render(
    <MemoryRouter>
      <ReviewDecision value={value} decided={vi.fn()} />
    </MemoryRouter>,
  );
}

it("offers one primary decision, with Reject last in the danger look (canvas AdmSubmission)", () => {
  mount();
  const buttons = Array.from(
    screen
      .getByRole("group", { name: "Review actions" })
      .querySelectorAll("button"),
  );
  expect(buttons).toEqual(
    [
      "Request account information",
      "Approve review pending terms",
      "Reject account submission",
    ].map((name) => screen.getByRole("button", { name })),
  );
  expect(buttons.map((button) => button.dataset.variant)).toEqual([
    "secondary",
    "primary",
    "destructive",
  ]);
});

it("asks for the reason before it asks to confirm a rejection", () => {
  mount();
  fireEvent.click(
    screen.getByRole("button", { name: "Reject account submission" }),
  );
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(post).not.toHaveBeenCalled();
});

it("rejects only after the confirm, and Keep reviewing sends nothing", async () => {
  vi.mocked(post).mockResolvedValue(value);
  mount();
  fireEvent.change(
    screen.getByRole("textbox", { name: /Seller-visible review reason/ }),
    { target: { value: "The screenshots don't match the account." } },
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Reject account submission" }),
  );
  const dialog = screen.getByRole("alertdialog", {
    name: "Reject this account submission?",
  });
  expect(dialog).toHaveAccessibleDescription("The seller sees your reason.");
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Keep reviewing" }));
  expect(screen.queryByRole("alertdialog")).toBeNull();
  expect(post).not.toHaveBeenCalled();

  fireEvent.click(
    screen.getByRole("button", { name: "Reject account submission" }),
  );
  const confirm = screen
    .getByRole("alertdialog")
    .querySelector<HTMLButtonElement>('[data-variant="destructive"]');
  if (!confirm) throw new Error("no confirm button");
  fireEvent.click(confirm);
  await waitFor(() => {
    expect(post).toHaveBeenCalledTimes(1);
  });
  expect(vi.mocked(post).mock.calls[0]?.[0]).toBe(
    `/admin/submissions/${value.submission.id}/reject`,
  );
});
