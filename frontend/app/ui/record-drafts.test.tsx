import "../../tests/dialog";
import { useState } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { createMemoryRouter, RouterProvider, Link } from "react-router";
import { it, expect } from "vitest";
import { RecordDraftBoundary, useRecordDraft } from "./record-drafts";
function Draft({ name }: { name: string }) {
  const [value, setValue] = useState("");
  useRecordDraft(!!value);
  return (
    <label>
      {name}
      <textarea
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
        }}
      />
    </label>
  );
}
it("aggregates independent local drafts without replacing another section's leave guard", async () => {
  const router = createMemoryRouter(
    [
      {
        path: "/order",
        element: (
          <RecordDraftBoundary>
            <Draft name="Public reply" />
            <Draft name="Delivery note" />
            <Link to="/queue">Queue</Link>
          </RecordDraftBoundary>
        ),
      },
      { path: "/queue", element: <h1>Queue destination</h1> },
    ],
    { initialEntries: ["/order"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.change(screen.getByLabelText("Public reply"), {
    target: { value: "Unsent customer reply" },
  });
  fireEvent.change(screen.getByLabelText("Delivery note"), {
    target: { value: "Unsent delivery note" },
  });
  fireEvent.change(screen.getByLabelText("Delivery note"), {
    target: { value: "" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Queue" }));
  // Round 8 (F6): a modal alert dialog, its heading focused.
  expect(await screen.findByRole("alertdialog")).toBeVisible();
  expect(
    screen.getByRole("heading", {
      name: "Leave without saving these changes?",
    }),
  ).toHaveFocus();
  fireEvent.click(screen.getByRole("button", { name: "Stay" }));
  expect(screen.getByLabelText("Public reply")).toHaveValue(
    "Unsent customer reply",
  );
  fireEvent.click(screen.getByRole("link", { name: "Queue" }));
  fireEvent.click(screen.getByRole("button", { name: "Leave without saving" }));
  expect(await screen.findByText("Queue destination")).toBeVisible();
});
