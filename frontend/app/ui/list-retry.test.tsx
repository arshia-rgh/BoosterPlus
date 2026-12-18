import { useEffect, useState } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { useListRetry } from "./list-retry";

// Child passive effects run before the list's own, so this records where focus
// is before any passive effect of the list could have moved it.
function Seen({ onSeen }: { onSeen: (element: Element | null) => void }) {
  useEffect(() => {
    onSeen(document.activeElement);
  }, [onSeen]);
  return null;
}

function List({ onSeen }: { onSeen: (element: Element | null) => void }) {
  const [state, setState] = useState<{ loading: boolean; error: unknown }>({
    loading: false,
    error: new Error("503"),
  });
  const { region, retry } = useListRetry<HTMLDivElement>("q", {
    ...state,
    reload: () => {
      setState({ loading: true, error: null });
    },
  });
  return (
    <>
      <button
        onClick={() => {
          setState({ loading: false, error: null });
        }}
      >
        Finish
      </button>
      <div ref={region}>
        {state.error ? (
          <div data-list-retry>
            <button onClick={retry}>Try again</button>
          </div>
        ) : state.loading ? (
          <p>Loading</p>
        ) : (
          <p data-list-result tabIndex={-1}>
            No results
            <Seen onSeen={onSeen} />
          </p>
        )}
      </div>
    </>
  );
}

function retryThenFinish(focusElsewhere: boolean) {
  const onSeen = vi.fn();
  render(<List onSeen={onSeen} />);
  const retry = screen.getByRole("button", { name: "Try again" });
  retry.focus();
  fireEvent.click(retry);
  const finish = screen.getByRole("button", { name: "Finish" });
  // The person moves on while the list reloads, or focus stays dropped.
  if (focusElsewhere) finish.focus();
  act(() => {
    // A programmatic click keeps focus where it is.
    finish.click();
  });
  return { onSeen, finish, result: screen.getByText("No results") };
}

it("focuses the result in the commit that shows it (#598)", () => {
  const { onSeen, result } = retryThenFinish(false);
  expect(onSeen).toHaveBeenCalledWith(result);
  expect(result).toHaveFocus();
});

it("leaves focus where the person moved it during the reload", () => {
  const { finish, result } = retryThenFinish(true);
  expect(finish).toHaveFocus();
  expect(result).not.toHaveFocus();
});
