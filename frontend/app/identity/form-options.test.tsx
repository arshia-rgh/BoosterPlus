import { useState } from "react";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { expect, it, vi } from "vitest";
import { Form, Text } from "./identity";

it("keeps the default submit after fields and places one opted-in submit before them with the same pending lock", async () => {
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
      <Form title="Save sample" submit={submit} submitPosition="start">
        <Text name="note" label="Note" defaultValue="Retained note" />
      </Form>
    </MemoryRouter>,
  );
  expect(screen.getAllByRole("button", { name: "Save sample" })).toHaveLength(
    1,
  );
  expect(
    screen
      .getByRole("button", { name: "Save sample" })
      .compareDocumentPosition(screen.getByLabelText("Note")) &
      Node.DOCUMENT_POSITION_FOLLOWING,
  ).toBeTruthy();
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
        submitPosition="start"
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
