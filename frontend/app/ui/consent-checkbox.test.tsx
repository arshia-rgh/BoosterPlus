import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { APIError } from "../identity/api";
import { ActionFields } from "./action-fields";
import { ConsentCheckbox, termsStamp } from "./consent-checkbox";
import { ToastRegion } from "./primitives/toast";

afterEach(() => {
  vi.useRealTimers();
});

function Consent({ binding = "a" }: { binding?: string }) {
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState<unknown>(null);
  return (
    <MemoryRouter>
      <ActionFields error={error}>
        <ConsentCheckbox
          name="accept_terms"
          label="I accept the order terms."
          checked={checked}
          onChange={setChecked}
          terms={<p>Full terms text.</p>}
          termsTitle="Order terms"
          version="terms-v2"
          date="2026-11-03T10:00:00Z"
          termsUrl="/terms"
          binding={binding}
        />
      </ActionFields>
      <button
        type="button"
        onClick={() => {
          if (checked) return;
          const missing = new APIError("Tick the box.");
          missing.issues = [{ path: "accept_terms", message: "Tick the box." }];
          setError(missing);
        }}
      >
        Continue to payment
      </button>
    </MemoryRouter>
  );
}

it("shows the terms in a scrollable box above an unticked, named checkbox", () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  render(<Consent />);
  const box = screen.getByRole("region", { name: "Order terms" });
  expect(box).toHaveTextContent("Full terms text.");
  expect(box).toHaveAttribute("tabindex", "0");
  expect(box.closest(".disclosure")).toBeNull();
  const checkbox = screen.getByRole("checkbox", {
    name: /I accept the order terms\. \(version terms-v2, 3 Nov\)/,
  });
  expect(checkbox).not.toBeChecked();
  expect(checkbox).toHaveAttribute("name", "accept_terms");
  expect(
    box.compareDocumentPosition(checkbox) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  const link = screen.getByRole("link", {
    name: "Open full terms in a new tab",
  });
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("href", "/terms");
});

it("keeps the confirm button enabled and moves focus to the checkbox with its error", async () => {
  render(<Consent />);
  const confirm = screen.getByRole("button", { name: "Continue to payment" });
  expect(confirm).toBeEnabled();
  fireEvent.click(confirm);
  expect(await screen.findByText("Tick the box.")).toBeInTheDocument();
  const checkbox = screen.getByRole("checkbox");
  expect(checkbox).toHaveAttribute("aria-invalid", "true");
  // Card #644 (DESIGN §6.9): one alert, the same text the box names.
  expect(screen.getAllByRole("alert")).toHaveLength(1);
  expect(screen.getByRole("alert")).toHaveTextContent("Tick the box.");
  expect(checkbox).toHaveAccessibleDescription("Tick the box.");
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  expect(checkbox).toHaveFocus();
  fireEvent.click(checkbox);
  expect(screen.queryByText("Tick the box.")).toBeNull();
});

const changedText = "Price changed. Please review and accept again.";

it("clears the tick and announces when what it is bound to changes", async () => {
  const view = render(
    <>
      <ToastRegion />
      <Consent binding="a" />
    </>,
  );
  fireEvent.click(screen.getByRole("checkbox"));
  expect(screen.getByRole("checkbox")).toBeChecked();
  view.rerender(
    <>
      <ToastRegion />
      <Consent binding="b" />
    </>,
  );
  expect(screen.getByRole("checkbox")).not.toBeChecked();
  // Shown in place with an icon, and said through the root polite region,
  // which existed before the message (§6.9).
  const notice = document.querySelector(".consent-changed");
  expect(notice).toHaveTextContent(changedText);
  expect(notice?.querySelector("svg.icon")).not.toBeNull();
  await waitFor(() => {
    expect(screen.getByRole("status")).toHaveTextContent(changedText);
  });
  fireEvent.click(screen.getByRole("checkbox"));
  expect(document.querySelector(".consent-changed")).toBeNull();
});

it("does not announce a change when nothing was ticked", async () => {
  const view = render(
    <>
      <ToastRegion />
      <Consent binding="a" />
    </>,
  );
  view.rerender(
    <>
      <ToastRegion />
      <Consent binding="b" />
    </>,
  );
  expect(document.querySelector(".consent-changed")).toBeNull();
  await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  expect(screen.getByRole("status")).toHaveTextContent("");
});

it("says the box is the complete agreement when there is no full-terms page", () => {
  render(
    <MemoryRouter>
      <ConsentCheckbox
        name="accept_funding"
        label="I accept the funding terms."
        checked={false}
        onChange={() => undefined}
        terms={<p>Funding terms.</p>}
      />
    </MemoryRouter>,
  );
  expect(
    screen.getByText("This box is the complete agreement."),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole("link", { name: /Open full terms/ }),
  ).not.toBeInTheDocument();
});

it("writes the stamp from whichever parts the data has", () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  expect(termsStamp("v1")).toBe("(version v1)");
  expect(termsStamp(undefined, "2026-01-05T00:00:00Z")).toBe("(5 Jan)");
  expect(termsStamp(undefined, "2025-01-05T00:00:00Z")).toBe("(5 Jan 2025)");
  expect(termsStamp()).toBe("");
});
