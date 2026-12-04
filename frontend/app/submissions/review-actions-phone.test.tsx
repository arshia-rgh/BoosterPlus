import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { emptyConfiguration } from "../catalog/model";
import type { Submission } from "./model";
import { ReviewActions } from "./record-parts";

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
  note: "Add your current rank.",
  conversation_id: "thread",
  media: [],
};

it("offers no review decision on an admin phone, only the notice and a read-only summary (round 11, J2)", () => {
  const { container } = render(
    <MemoryRouter>
      <ReviewActions value={value} admin reload={vi.fn()} />
    </MemoryRouter>,
  );
  // Every decision control and the reason field sit in the region the admin
  // shell hides below 768.
  for (const name of [
    "Request account information",
    "Reject account submission",
    "Approve review pending terms",
  ])
    expect(
      screen.getByRole("button", { name }).closest("[data-edit-entry]"),
    ).not.toBeNull();
  for (const field of container.querySelectorAll("textarea, input, select"))
    expect(field.closest("[data-edit-entry]")).not.toBeNull();
  // The phone summary: the notice card, the status and the reason given.
  const summary = container.querySelector("[data-phone-only]");
  expect(summary).not.toBeNull();
  expect(summary).toHaveTextContent("Editing needs a larger screen.");
  expect(summary).toHaveTextContent("Status:");
  expect(summary).toHaveTextContent("Reason given: Add your current rank.");
  expect(summary?.querySelector("button, textarea, input, select")).toBeNull();
});

it("keeps the seller's own actions as they are", () => {
  const { container } = render(
    <MemoryRouter>
      <ReviewActions value={value} admin={false} reload={vi.fn()} />
    </MemoryRouter>,
  );
  expect(container.querySelector("[data-phone-only]")).toBeNull();
  expect(container.querySelector("[data-edit-entry]")).toBeNull();
});
