import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";
import { MemoryRouter, useLocation, useNavigate } from "react-router";
import { expect, it, vi } from "vitest";
import { RecordShell } from "./record-shell";

function Example() {
  const [draft, setDraft] = useState("");
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <RecordShell
        id="PL-1042"
        title="Order"
        workspace="My account"
        status="Awaiting quote"
        back={{ to: "/orders?status=active", label: "Active orders" }}
        sections={[
          { id: "overview", label: "Overview" },
          { id: "messages", label: "Messages" },
        ]}
      >
        {(section) =>
          section === "messages" ? (
            <label>
              Private support draft
              <textarea
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value);
                }}
              />
            </label>
          ) : (
            <p>Your quote is being reviewed.</p>
          )
        }
      </RecordShell>
      <output aria-label="Current address">
        {location.pathname + location.search}
      </output>
      <button
        type="button"
        onClick={() => {
          void navigate(-1);
        }}
      >
        Browser back
      </button>
    </>
  );
}

it("keeps record identity, URL context and caller-owned drafts through local navigation and Back", () => {
  render(
    <MemoryRouter initialEntries={["/orders/PL-1042?from=active"]}>
      <Example />
    </MemoryRouter>,
  );
  const heading = screen.getByRole("heading", { name: "Order PL-1042" });
  fireEvent.click(screen.getByRole("link", { name: "Messages" }));
  expect(screen.getByLabelText("Current address")).toHaveTextContent(
    // Customer order sections are paths (03 §3.1).
    "/orders/PL-1042/messages?from=active",
  );
  expect(screen.getByRole("heading", { name: "Order PL-1042" })).toBe(heading);
  fireEvent.change(screen.getByLabelText("Private support draft"), {
    target: { value: "Please check my request" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  fireEvent.click(screen.getByRole("button", { name: "Browser back" }));
  expect(screen.getByLabelText("Private support draft")).toHaveValue(
    "Please check my request",
  );
  expect(screen.getByRole("link", { name: "← Active orders" })).toHaveAttribute(
    "href",
    "/orders?status=active",
  );
});

it("uses a safe local section for an unknown deep link", () => {
  render(
    <MemoryRouter initialEntries={["/orders/PL-1042?section=unknown"]}>
      <Example />
    </MemoryRouter>,
  );
  expect(screen.getByRole("link", { name: "Overview" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(screen.getByText("Your quote is being reviewed.")).toBeVisible();
});

function RetainedInput() {
  const [value, setValue] = useState("");
  return (
    <label>
      Local draft
      <input
        value={value}
        onChange={(event) => {
          setValue(event.target.value);
        }}
      />
    </label>
  );
}
it("retains visited ordinary drafts while unmounting payment instructions and keeping list history", () => {
  render(
    <MemoryRouter
      initialEntries={[
        {
          pathname: "/orders/PL-1042",
          state: { orderListSearch: "state=quoted" },
        },
      ]}
    >
      <RecordShell
        id="PL-1042"
        title="Order"
        workspace="My account"
        status="Quote ready"
        back={{ to: "/orders", label: "Orders" }}
        sections={[
          { id: "overview", label: "Overview" },
          { id: "messages", label: "Messages" },
          { id: "payment", label: "Payment" },
        ]}
        keepMounted={["messages"]}
      >
        {(section) =>
          section === "messages" ? (
            <RetainedInput />
          ) : section === "payment" ? (
            <p>Fresh payment instructions</p>
          ) : (
            <p>Order overview</p>
          )
        }
      </RecordShell>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByRole("link", { name: "Messages" }));
  fireEvent.change(screen.getByLabelText("Local draft"), {
    target: { value: "Unsent ordinary draft" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Payment" }));
  expect(screen.getByLabelText("Local draft")).not.toBeVisible();
  expect(screen.getByText("Fresh payment instructions")).toBeVisible();
  fireEvent.click(screen.getByRole("link", { name: "Messages" }));
  expect(screen.getByLabelText("Local draft")).toHaveValue(
    "Unsent ordinary draft",
  );
  expect(
    screen.queryByText("Fresh payment instructions"),
  ).not.toBeInTheDocument();
});

it("keeps the active section visible when an earlier link resizes, without moving focus or vertical scroll", async () => {
  const observed = new Set<Element>();
  let notifyResize: (target: Element) => void = () => {
    throw new Error("Resize observer is not installed");
  };
  const disconnect = vi.fn(() => {
    observed.clear();
  });
  vi.stubGlobal(
    "ResizeObserver",
    class {
      constructor(callback: () => void) {
        notifyResize = (target) => {
          if (observed.has(target)) callback();
        };
      }
      observe(target: Element) {
        observed.add(target);
      }
      disconnect = disconnect;
    },
  );
  const fontDescriptor = Object.getOwnPropertyDescriptor(document, "fonts");
  let finishFonts: () => void = () => {
    throw new Error("Font readiness callback is not installed");
  };
  const fontsReady = new Promise<void>((resolve) => {
    finishFonts = resolve;
  });
  Object.defineProperty(document, "fonts", {
    configurable: true,
    value: { ready: fontsReady },
  });
  try {
    const view = render(
      <MemoryRouter initialEntries={["/admin/orders/PL-1042?section=payment"]}>
        <RecordShell
          id="PL-1042"
          title="Order"
          workspace="Admin workspace"
          status="Paid"
          stickyStatus="Paid"
          back={{ to: "/admin/orders", label: "Order queue" }}
          sections={[
            { id: "overview", label: "Overview" },
            { id: "payment", label: "Payment & cases" },
          ]}
        >
          {() => (
            <input aria-label="Current draft" defaultValue="Keep this note" />
          )}
        </RecordShell>
      </MemoryRouter>,
    );
    const navigation = screen.getByRole("navigation", {
      name: "Order sections",
    });
    const previousLink = screen.getByRole("link", { name: "Overview" });
    const activeLink = screen.getByRole("link", { name: "Payment & cases" });
    const draft = screen.getByRole("textbox", { name: "Current draft" });
    let earlierWidth = 100;
    vi.spyOn(navigation, "getBoundingClientRect").mockImplementation(
      () => new DOMRect(100, 50, 300, 44),
    );
    vi.spyOn(activeLink, "getBoundingClientRect").mockImplementation(
      () =>
        new DOMRect(100 + earlierWidth - navigation.scrollLeft, 50, 140, 44),
    );
    navigation.scrollTop = 37;
    draft.focus();
    notifyResize(navigation);
    expect(navigation.scrollLeft).toBe(20);
    // Only the preceding link resized. The navigation and active link sizes stay fixed.
    earlierWidth = 400;
    notifyResize(previousLink);
    expect(navigation.scrollLeft).toBe(320);
    const frame = navigation.getBoundingClientRect();
    const selected = activeLink.getBoundingClientRect();
    expect(selected.left).toBeGreaterThanOrEqual(frame.left);
    expect(selected.right).toBeLessThanOrEqual(frame.right);
    expect(activeLink).toHaveAttribute("aria-current", "page");
    expect(draft).toHaveFocus();
    expect(draft).toHaveValue("Keep this note");
    expect(navigation.scrollTop).toBe(37);
    view.unmount();
    expect(disconnect).toHaveBeenCalledOnce();
    earlierWidth = 900;
    finishFonts();
    await fontsReady;
    expect(navigation.scrollLeft).toBe(320);
  } finally {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    if (fontDescriptor)
      Object.defineProperty(document, "fonts", fontDescriptor);
    else Reflect.deleteProperty(document, "fonts");
  }
});

it("keeps the shell and a typed draft when moving between Overview and a section route (R9-01)", async () => {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const router = createMemoryRouter(
    [{ path: "/orders/:id/:section?", element: <Example /> }],
    { initialEntries: ["/orders/PL-1042"] },
  );
  render(<RouterProvider router={router} />);
  const heading = screen.getByRole("heading", { name: "Order PL-1042" });
  fireEvent.click(screen.getByRole("link", { name: "Messages" }));
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/orders/PL-1042/messages");
  });
  fireEvent.change(screen.getByLabelText("Private support draft"), {
    target: { value: "Keep this" },
  });
  fireEvent.click(screen.getByRole("link", { name: "Overview" }));
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/orders/PL-1042");
  });
  fireEvent.click(screen.getByRole("link", { name: "Messages" }));
  await waitFor(() => {
    expect(screen.getByLabelText("Private support draft")).toHaveValue(
      "Keep this",
    );
  });
  expect(screen.getByRole("heading", { name: "Order PL-1042" })).toBe(heading);
});

it("replaces a section the record does not have with the one shown", async () => {
  const { createMemoryRouter, RouterProvider } = await import("react-router");
  const router = createMemoryRouter(
    [{ path: "/orders/:id/:section?", element: <Example /> }],
    { initialEntries: ["/orders/PL-1042/unknown"] },
  );
  render(<RouterProvider router={router} />);
  await waitFor(() => {
    expect(router.state.location.pathname).toBe("/orders/PL-1042");
  });
});

it("brings a focused tab fully into view in a scrolling row (round 12, L6)", () => {
  render(
    <MemoryRouter>
      <RecordShell
        id="PL-1042"
        title="Order"
        workspace="My account"
        status="Queued"
        sections={[
          { id: "overview", label: "Overview" },
          { id: "messages", label: "Messages" },
          { id: "progress", label: "Progress & sessions" },
        ]}
      >
        {() => <p>Record</p>}
      </RecordShell>
    </MemoryRouter>,
  );
  const nav = screen.getByRole("navigation", { name: "Order sections" });
  const tab = screen.getByRole("link", { name: "Progress & sessions" });
  const scroll = vi.fn();
  tab.scrollIntoView = scroll;
  // A row that fits leaves the page alone.
  fireEvent.focus(tab);
  expect(scroll).not.toHaveBeenCalled();
  Object.defineProperty(nav, "scrollWidth", { configurable: true, value: 552 });
  Object.defineProperty(nav, "clientWidth", { configurable: true, value: 358 });
  fireEvent.focus(tab);
  expect(scroll).toHaveBeenCalledWith({ block: "nearest", inline: "nearest" });
});
