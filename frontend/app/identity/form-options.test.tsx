import { useState, type ReactNode } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { EntryProgress, Form, Text } from "./identity";

it("puts the submit after the fields, and in one row with its other actions when it has some, with the same pending lock", async () => {
  let finish: (() => void) | undefined;
  const submit = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const { rerender } = render(
    <MemoryRouter>
      <Form title="Save sample" submit={submit}>
        <Text name="note" label="Note" defaultValue="Retained note" />
      </Form>
    </MemoryRouter>,
  );
  const field = screen.getByLabelText("Note");
  const button = screen.getByRole("button", { name: "Save sample" });
  expect(
    field.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
  rerender(
    <MemoryRouter>
      <Form
        title="Save sample"
        submit={submit}
        actions={<button type="button">Check sample</button>}
      >
        <Text name="note" label="Note" defaultValue="Retained note" />
      </Form>
    </MemoryRouter>,
  );
  expect(screen.getAllByRole("button", { name: "Save sample" })).toHaveLength(
    1,
  );
  expect(
    screen.getByRole("button", { name: "Check sample" }).closest(".submit-row"),
  ).toContainElement(screen.getByRole("button", { name: "Save sample" }));
  fireEvent.click(screen.getByRole("button", { name: "Save sample" }));
  expect(screen.getByLabelText("Note")).toBeDisabled();
  const form = screen.getByLabelText("Note").closest("form");
  if (!form) throw new Error("Sample form missing");
  fireEvent.submit(form);
  expect(submit).toHaveBeenCalledTimes(1);
  act(() => {
    finish?.();
  });
  await waitFor(() => expect(screen.getByLabelText("Note")).not.toBeDisabled());
  expect(screen.getByLabelText("Note")).toHaveValue("Retained note");
});

it("reveals a hidden invalid section before focusing without submitting or losing other values", async () => {
  const submit = vi.fn();
  function Sample() {
    const [hidden, setHidden] = useState(true);
    return (
      <Form
        title="Save grouped sample"
        submit={submit}
        revealField={() => {
          setHidden(false);
        }}
      >
        <Text name="retained" label="Retained" defaultValue="Still here" />
        <button
          type="button"
          onClick={() => {
            setHidden(true);
          }}
        >
          Hide detail section
        </button>
        <section hidden={hidden}>
          <Text name="required" label="Required detail" />
        </section>
      </Form>
    );
  }
  render(
    <MemoryRouter>
      <Sample />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText("Required detail")).not.toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Save grouped sample" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Required detail")).toHaveFocus();
  });
  expect(screen.getByLabelText("Required detail")).toBeVisible();
  expect(screen.getByLabelText("Retained")).toHaveValue("Still here");
  fireEvent.click(screen.getByRole("button", { name: "Hide detail section" }));
  expect(screen.getByLabelText("Required detail")).not.toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: /^Required detail:/ }));
  await waitFor(() => {
    expect(screen.getByLabelText("Required detail")).toBeVisible();
  });
  await waitFor(() => {
    expect(screen.getByLabelText("Required detail")).toHaveFocus();
  });
  expect(submit).not.toHaveBeenCalled();
});

it("locks only the fields while sending, so the busy submit keeps focus", async () => {
  let finish: (() => void) | undefined;
  const submit = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  render(
    <MemoryRouter>
      <Form title="Save sample" submit={submit}>
        <Text name="note" label="Note" defaultValue="Retained note" />
      </Form>
    </MemoryRouter>,
  );
  const button = screen.getByRole("button", { name: "Save sample" });
  button.focus();
  fireEvent.click(button);
  expect(screen.getByLabelText("Note")).toBeDisabled();
  // #637: a disabled button would drop focus; busy is aria-disabled instead.
  expect(button).not.toBeDisabled();
  expect(button).toHaveAttribute("aria-busy", "true");
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toHaveFocus();
  fireEvent.click(button);
  expect(submit).toHaveBeenCalledTimes(1);
  act(() => {
    finish?.();
  });
  await waitFor(() => {
    expect(button).not.toHaveAttribute("aria-busy");
  });
  expect(button).toHaveFocus();
});

it("moves focus from a locked field to the busy submit on Enter (#637)", async () => {
  let finish: (() => void) | undefined;
  const submit = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  render(
    <MemoryRouter>
      <Form title="Save sample" submit={submit}>
        <Text name="note" label="Note" defaultValue="Retained note" />
      </Form>
    </MemoryRouter>,
  );
  const field = screen.getByLabelText("Note");
  field.focus();
  const form = field.closest("form");
  if (!form) throw new Error("Missing form");
  fireEvent.submit(form);
  expect(field).toBeDisabled();
  expect(screen.getByRole("button", { name: "Save sample" })).toHaveFocus();
  act(() => {
    finish?.();
  });
  await waitFor(() => {
    expect(field).toBeEnabled();
  });
});

it("keeps focus on a sign-in method's busy submit and locks the other methods", async () => {
  let finish: (() => void) | undefined;
  const submit = vi.fn(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  function Entry({ children }: { children: ReactNode }) {
    const [busy, setBusy] = useState(false);
    const entry = {
      busy,
      acquire: () => {
        if (busy) return false;
        setBusy(true);
        return true;
      },
      release: () => {
        setBusy(false);
      },
      retryAt: undefined,
      setRetryAt: () => undefined,
    };
    return <EntryProgress value={entry}>{children}</EntryProgress>;
  }
  render(
    <MemoryRouter>
      <Entry>
        <Form title="Email" submit={submit}>
          <Text name="note" label="Note" defaultValue="Retained note" />
        </Form>
        <Form title="Other method" submit={vi.fn()} />
      </Entry>
    </MemoryRouter>,
  );
  const button = screen.getByRole("button", { name: "Email" });
  button.focus();
  fireEvent.click(button);
  expect(button).not.toBeDisabled();
  expect(button).toHaveAttribute("aria-disabled", "true");
  expect(button).toHaveFocus();
  expect(screen.getByLabelText("Note")).toBeDisabled();
  expect(screen.getByRole("button", { name: "Other method" })).toBeDisabled();
  act(() => {
    finish?.();
  });
  await waitFor(() => {
    expect(button).not.toHaveAttribute("aria-busy");
  });
  expect(button).toHaveFocus();
});
