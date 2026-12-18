import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import type { Blocker, Work } from "./model";
import { BeforeWorkChecklist } from "./readiness";

const work = {
  order_id: "order",
  state: "queued",
  mode: "account",
  alias: "Alex",
  coordination_id: "thread",
  earnings_id: "pay",
} as Work;
const state = (...blockers: Blocker[]) => ({
  data: {
    ready: false,
    requirement: "pay_agreement",
    checked_at: "",
    blockers,
  },
  error: null,
  reload: vi.fn(),
});
const signIn: Blocker = { requirement: "game_access", state: "no_form" };

it("holds back the sign-in action while pay is unsettled, and says why", () => {
  render(
    <MemoryRouter>
      <BeforeWorkChecklist
        audience="admin"
        work={work}
        readiness={state(
          { requirement: "pay_agreement", state: "proposed" },
          signIn,
        )}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByText("Send this after the booster accepts pay."),
  ).toBeVisible();
  expect(
    screen.queryByRole("link", { name: "Send sign-in form" }),
  ).not.toBeInTheDocument();
  expect(screen.getByText("Next")).toBeVisible();
  expect(screen.queryByText("Your turn")).not.toBeInTheDocument();
});

it("offers the sign-in action once pay is settled", () => {
  render(
    <MemoryRouter>
      <BeforeWorkChecklist
        audience="admin"
        work={work}
        readiness={state(signIn)}
      />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "Send sign-in form" })).toBeVisible();
  // Card #713: an h2 beside Order details on the record overview (D2 look).
  expect(
    screen.getByRole("heading", { level: 2, name: "Before work can start" }),
  ).toHaveClass("section-heading");
});

it("doesn't repeat a lone blocker the banner already states", () => {
  const { container } = render(
    <MemoryRouter>
      <BeforeWorkChecklist
        audience="admin"
        work={work}
        readiness={state(signIn)}
        minimum={2}
      />
    </MemoryRouter>,
  );
  expect(container).toBeEmptyDOMElement();
});
