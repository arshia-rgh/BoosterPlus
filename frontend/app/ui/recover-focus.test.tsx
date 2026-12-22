import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { expect, it } from "vitest";
import { useRecoverFocus } from "./recover-focus";

function Work({ removes = false }: { removes?: boolean }) {
  const [done, setDone] = useState(false);
  useRecoverFocus(done, () =>
    done ? document.getElementById("result") : null,
  );
  return (
    <>
      {!(removes && done) && (
        <button
          disabled={done}
          onClick={() => {
            setDone(true);
          }}
        >
          Work
        </button>
      )}
      <button>Elsewhere</button>
      <p id="result">Result</p>
    </>
  );
}

// Card #753: a focused control that is disabled or removed hands focus on.
it.each([false, true])(
  "moves focus to the target when the focused control goes away (removed: %s)",
  (removes) => {
    render(<Work removes={removes} />);
    // Nothing moves on mount, although nothing has focus yet.
    expect(document.body).toHaveFocus();
    const work = screen.getByRole("button", { name: "Work" });
    work.focus();
    fireEvent.click(work);
    expect(screen.getByText("Result")).toHaveFocus();
  },
);

it("leaves a page alone when nothing had focus", () => {
  render(<Work />);
  fireEvent.click(screen.getByRole("button", { name: "Work" }));
  expect(screen.getByRole("button", { name: "Work" })).toBeDisabled();
  expect(document.body).toHaveFocus();
});

it("leaves focus the person has already moved", () => {
  render(<Work />);
  const elsewhere = screen.getByRole("button", { name: "Elsewhere" });
  elsewhere.focus();
  fireEvent.click(screen.getByRole("button", { name: "Work" }));
  expect(elsewhere).toHaveFocus();
});
