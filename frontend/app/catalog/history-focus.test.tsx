import { useEffect, useState } from "react";
import { act, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { History } from "./admin";
import { emptyConfiguration } from "./model";

// An earlier sibling's passive effect runs before History's own: it presses
// "Earlier releases" while History's effect from the render that showed the
// button is still pending, as a fast click under load does (#653).
function PressBeforeHistoryEffects() {
  useEffect(() => {
    screen.getByRole("button", { name: "Earlier releases" }).click();
  }, []);
  return null;
}

function Page() {
  const [busy, setBusy] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  return (
    <>
      <PressBeforeHistoryEffects />
      <History
        entries={[
          {
            id: "release-1",
            game_id: "game",
            slug: "synthetic-game",
            version: 1,
            paused: false,
            created_at: "2026-12-01T10:00:00Z",
            configuration: emptyConfiguration("Synthetic game"),
          },
        ]}
        busy={busy}
        hasMore={hasMore}
        more={() => {
          setBusy(true);
        }}
      />
      <button
        onClick={() => {
          setBusy(false);
          setHasMore(false);
        }}
      >
        Last page arrives
      </button>
    </>
  );
}

it("keeps a press made before the history's effects ran (#653)", () => {
  render(<Page />);
  // Busy keeps the button focusable and refuses presses (#637).
  const earlier = screen.getByRole("button", { name: "Earlier releases" });
  expect(earlier).toHaveAttribute("aria-busy", "true");
  expect(earlier).toHaveAttribute("aria-disabled", "true");
  act(() => {
    // A programmatic click keeps focus where it is.
    screen.getByRole("button", { name: "Last page arrives" }).click();
  });
  expect(screen.queryByRole("button", { name: "Earlier releases" })).toBeNull();
  expect(document.querySelector(".catalog-history ul")).toHaveFocus();
});
