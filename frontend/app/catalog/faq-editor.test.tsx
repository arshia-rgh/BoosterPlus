import { useState } from "react";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { focusValidationTarget } from "../ui/form-validation";
import FAQEditor from "./faq-editor";
import type { Configuration } from "./model";

const initial = [
  { question: "First question", answer: "First complete answer." },
  { question: "Second question", answer: "Second complete answer." },
];
function Controlled({
  initialValue = initial,
}: {
  initialValue?: Configuration["faqs"];
}) {
  const [value, setValue] = useState(initialValue);
  return <FAQEditor value={value} change={setValue} />;
}
function required<T>(value: T | null | undefined): T {
  if (value == null) throw new Error("Expected a rendered FAQ control.");
  return value;
}
function summary(value: HTMLElement) {
  return required(
    value.querySelector<HTMLButtonElement>(":scope > .disclosure-trigger"),
  );
}
function isOpen(value: HTMLElement) {
  return summary(value).getAttribute("aria-expanded") === "true";
}
function rows() {
  return [...document.querySelectorAll<HTMLElement>(".catalog-faq-row")];
}

it("starts with named closed rows and keeps an unsent answer after closing and reopening", async () => {
  render(<Controlled />);
  const first = required(rows()[0]);
  const answer = within(first).getByLabelText("Answer");
  expect(isOpen(first)).toBe(false);
  expect(answer).not.toBeVisible();
  fireEvent.click(summary(first));
  await waitFor(() => expect(answer).toBeVisible());
  fireEvent.change(answer, {
    target: { value: "Retain this exact unsent answer." },
  });
  fireEvent.click(summary(first));
  fireEvent.click(summary(first));
  await waitFor(() => expect(answer).toBeVisible());
  expect(answer).toHaveValue("Retain this exact unsent answer.");
  expect(summary(first)).toHaveTextContent("Unsaved edit");
});

it("keeps both editors, their input nodes and text when a row is reordered", async () => {
  render(<Controlled />);
  const first = required(rows()[0]);
  const second = required(rows()[1]);
  fireEvent.click(summary(first));
  fireEvent.click(summary(second));
  const answer = within(second).getByLabelText("Answer");
  fireEvent.change(answer, {
    target: { value: "Second draft follows its row." },
  });
  fireEvent.click(within(second).getByRole("button", { name: "Move up" }));
  await waitFor(() => {
    expect(rows()[0]).toBe(second);
  });
  expect(within(required(rows()[0])).getByLabelText("Answer")).toBe(answer);
  expect(answer).toHaveValue("Second draft follows its row.");
  expect(isOpen(first)).toBe(true);
  expect(isOpen(second)).toBe(true);
  expect(summary(second)).toHaveFocus();
  expect(answer).toHaveAttribute("name", "faqs.0.answer");
});

it("opens a new FAQ and focuses its question while retaining existing drafts", async () => {
  render(<Controlled />);
  fireEvent.click(screen.getByRole("button", { name: "Add FAQ" }));
  const added = required(rows()[2]);
  await waitFor(() =>
    expect(within(added).getByLabelText("Question")).toHaveFocus(),
  );
  expect(isOpen(added)).toBe(true);
  expect(isOpen(required(rows()[0]))).toBe(false);
  expect(within(required(rows()[0])).getByLabelText("Answer")).toHaveValue(
    required(initial[0]).answer,
  );
});

it("reveals the exact hidden row for field validation without changing another draft", async () => {
  render(<Controlled />);
  const second = required(rows()[1]);
  const answer = within(second).getByLabelText("Answer");
  focusValidationTarget(answer);
  await waitFor(() => {
    expect(isOpen(second)).toBe(true);
  });
  expect(answer).toHaveFocus();
  expect(isOpen(required(rows()[0]))).toBe(false);
  expect(within(required(rows()[0])).getByLabelText("Answer")).toHaveValue(
    required(initial[0]).answer,
  );
});

it("preserves the twenty-row limit and focuses the surviving row after removal", async () => {
  const change = vi.fn();
  const { unmount } = render(
    <FAQEditor
      value={Array.from({ length: 20 }, (_, i) => ({
        question: `Question ${String(i)}`,
        answer: "Saved answer",
      }))}
      change={change}
    />,
  );
  expect(screen.getByRole("button", { name: "Add FAQ" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Add FAQ" }));
  expect(change).not.toHaveBeenCalled();
  unmount();
  render(<Controlled />);
  const first = required(rows()[0]);
  const second = required(rows()[1]);
  fireEvent.click(summary(first));
  fireEvent.click(within(first).getByRole("button", { name: "Remove" }));
  await waitFor(() => {
    expect(rows()).toHaveLength(1);
  });
  expect(rows()[0]).toBe(second);
  expect(summary(second)).toHaveFocus();
});
