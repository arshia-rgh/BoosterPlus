import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it } from "vitest";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import type { Detail } from "./model";
import { OrderHead, OrderTrack } from "./order-head";

const states = () =>
  [...document.querySelectorAll(".op-steps li")].map(
    (step) => step.getAttribute("data-state") ?? "",
  );

// Card #566 (canvas OrderDetail): finished steps are ringed, the step under
// way is filled; a reached "In progress" (and a custom boost's reached
// "Paid", card #645) is still under way. Assistive
// technology hears the step the order has reached.
it.each([
  [0, false, ["done", "on", "todo", "todo"], "Paid"],
  [1, false, ["done", "done", "on", "todo"], "In progress"],
  [2, false, ["done", "done", "on", "todo"], "In progress"],
  [3, false, ["done", "done", "done", "done"], null],
  [0, true, ["done", "on", "todo", "todo"], "Price accepted"],
  [1, true, ["done", "done", "on", "todo"], "Paid"],
  // Card #645: a paid custom boost still being worked on keeps Paid
  // current; Done is reached only once the order is completed.
  [2, true, ["done", "done", "on", "todo"], "Paid"],
  [3, true, ["done", "done", "done", "done"], null],
] as const)(
  "marks reached step %i (custom %s) as the canvas draws it",
  (reached, custom, expected, current) => {
    render(<OrderTrack reached={reached} custom={custom} />);
    expect(states()).toEqual(expected);
    const list = screen.getByRole("list", { name: "Order steps" });
    // DESIGN §6.5: the filled step is the current one; the others say
    // whether they are finished.
    const on = list.querySelector('[aria-current="step"]');
    if (current) expect(on?.textContent.replace(/^\d/, "")).toBe(current);
    else expect(on).toBeNull();
    for (const step of list.querySelectorAll("li:not([aria-current])"))
      expect(step).toHaveTextContent(
        step.getAttribute("data-state") === "done"
          ? /Completed$/
          : /Not started$/,
      );
  },
);

// Engineer round 5 (card #566): while access is checked the record is
// hidden, so the route keeps its own visible h1 and back link.
it.each([
  [true, "Epic II to Mythic"],
  [false, "Order details"],
])("owns the page's h1 only when it is shown (owns %s)", (owns, h1) => {
  const detail = {
    order: {
      id: "5a6e0000-0000-4000-8000-000000000001",
      slug: "mobile-legends",
      game_name: "Mobile Legends",
      state: "awaiting_payment",
      kind: "package",
      created_at: "2026-12-14T10:00:00Z",
    },
  } as unknown as Detail;
  render(
    <MemoryRouter>
      <PageTitleProvider note={<p>Not sent.</p>}>
        <PageHeader title="Order details" />
        <div hidden={!owns}>
          <OrderHead
            detail={detail}
            product="Epic II to Mythic"
            rank={undefined}
            owns={owns}
          />
        </div>
      </PageTitleProvider>
    </MemoryRouter>,
  );
  expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(h1);
  // The page's note follows the title that is shown (#862).
  expect(screen.getAllByText("Not sent.")).toHaveLength(1);
  expect(screen.getByText("Not sent.")).toBeVisible();
});
