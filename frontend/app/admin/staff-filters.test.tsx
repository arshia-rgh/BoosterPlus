import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it } from "vitest";
import { useSearchParams } from "../portal-router";
import { StaffFilters } from "./staff-page";

function Page() {
  const [params, setParams] = useSearchParams();
  return (
    <StaffFilters
      label="Filter rows"
      search={{ key: "q", label: "Search", value: params.get("q") ?? "" }}
      selects={[
        {
          key: "state",
          label: "State",
          value: params.get("state") ?? "",
          options: [
            ["", "All"],
            ["draft", "Draft"],
          ],
        },
        {
          key: "kind",
          label: "Kind",
          value: params.get("kind") ?? "",
          options: [
            ["", "Any"],
            ["boost", "Boost"],
          ],
        },
      ]}
      // Like every caller: the next URL is built on the latest one.
      apply={(key, value) => {
        setParams((next) => {
          if (value) next.set(key, value);
          else next.delete(key);
          return next;
        });
      }}
    />
  );
}

it("keeps a search that is still loading when a select changes (#658)", async () => {
  let land = () => {};
  const gate = new Promise<null>((resolve) => {
    land = () => {
      resolve(null);
    };
  });
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: <Page />,
        // The search navigation stays pending until the test lets it land.
        loader: ({ request }) =>
          new URL(request.url).searchParams.has("q") ? gate : null,
      },
    ],
    { initialEntries: ["/"] },
  );
  render(<RouterProvider router={router} />);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: " wild " } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter rows" }));
  fireEvent.change(screen.getByLabelText("State"), {
    target: { value: "draft" },
  });
  // The choice shows while the search loads.
  expect(screen.getByLabelText("State")).toHaveValue("draft");
  await act(async () => {
    land();
    await gate;
  });
  await waitFor(() => {
    const params = new URLSearchParams(router.state.location.search);
    expect(params.get("q")).toBe("wild");
    expect(params.get("state")).toBe("draft");
  });
  // The field keeps the search as it applies, without the sent spaces.
  expect(screen.getByLabelText("Search")).toHaveValue("wild");
});

it("keeps every select changed while one search loads (#658)", async () => {
  const { router, land } = pending(["/"]);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: "wild" } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter rows" }));
  fireEvent.change(screen.getByLabelText("State"), {
    target: { value: "draft" },
  });
  fireEvent.change(screen.getByLabelText("Kind"), {
    target: { value: "boost" },
  });
  // Both choices show while the search loads, and the URL already asks for all three.
  expect(screen.getByLabelText("State")).toHaveValue("draft");
  expect(screen.getByLabelText("Kind")).toHaveValue("boost");
  expect(
    new URLSearchParams(router.state.navigation.location?.search).toString(),
  ).toBe("q=wild&state=draft&kind=boost");
  await act(async () => {
    land();
    await Promise.resolve();
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=wild&state=draft&kind=boost");
  });
  expect(screen.getByLabelText("State")).toHaveValue("draft");
  expect(screen.getByLabelText("Kind")).toHaveValue("boost");
});

it("keeps an empty choice (All) made while the search loads (#658)", async () => {
  let land = () => {};
  const gate = new Promise<null>((resolve) => {
    land = () => {
      resolve(null);
    };
  });
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: <Page />,
        loader: ({ request }) =>
          new URL(request.url).searchParams.has("q") ? gate : null,
      },
    ],
    { initialEntries: ["/?state=draft"] },
  );
  render(<RouterProvider router={router} />);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: "wild" } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter rows" }));
  fireEvent.change(screen.getByLabelText("State"), { target: { value: "" } });
  expect(screen.getByLabelText("State")).toHaveValue("");
  await act(async () => {
    land();
    await gate;
  });
  await waitFor(() => {
    const params = new URLSearchParams(router.state.location.search);
    expect(params.get("q")).toBe("wild");
    expect(params.has("state")).toBe(false);
  });
  expect(screen.getByLabelText("State")).toHaveValue("");
});

function pending(initial: string[]) {
  let land = () => {};
  const gate = new Promise<null>((resolve) => {
    land = () => {
      resolve(null);
    };
  });
  const router = createMemoryRouter(
    [
      {
        path: "/",
        element: <Page />,
        // Only the search "wild" stays pending.
        loader: ({ request }) =>
          new URL(request.url).searchParams.get("q") === "wild" ? gate : null,
      },
    ],
    { initialEntries: initial, initialIndex: initial.length - 1 },
  );
  render(<RouterProvider router={router} />);
  return { router, land };
}

it("applies selects again once another link replaces a pending search (#658)", async () => {
  const { router } = pending(["/"]);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: "wild" } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter rows" }));
  // A page link that keeps the old search replaces the pending one.
  await act(() => router.navigate("/?page=2"));
  expect(screen.getByLabelText("Search")).toHaveValue("");
  fireEvent.change(screen.getByLabelText("State"), {
    target: { value: "draft" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?page=2&state=draft");
  });
  expect(screen.getByLabelText("State")).toHaveValue("draft");
});

it("drops a choice made while the search loads when Back replaces it (#658)", async () => {
  const { router } = pending(["/?state=draft", "/"]);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: "wild" } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter rows" }));
  fireEvent.change(screen.getByLabelText("Kind"), {
    target: { value: "boost" },
  });
  expect(screen.getByLabelText("Kind")).toHaveValue("boost");
  await act(() => router.navigate(-1));
  await waitFor(() => {
    expect(router.state.location.search).toBe("?state=draft");
  });
  // Back stays Back: nothing is pushed after it, and the form shows the URL.
  await waitFor(() => {
    expect(router.state.navigation.state).toBe("idle");
  });
  expect(router.state.historyAction).toBe("POP");
  expect(router.state.location.search).toBe("?state=draft");
  expect(screen.getByLabelText("State")).toHaveValue("draft");
  expect(screen.getByLabelText("Kind")).toHaveValue("");
});

it("follows the URL when Back lands on the same search (#658)", async () => {
  const { router, land } = pending(["/?q=wild", "/"]);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: "wild" } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter rows" }));
  fireEvent.change(screen.getByLabelText("State"), {
    target: { value: "draft" },
  });
  // Back runs the same gated search: let it land.
  await act(async () => {
    const back = router.navigate(-1);
    land();
    await back;
  });
  await waitFor(() => {
    expect(router.state.navigation.state).toBe("idle");
  });
  expect(router.state.historyAction).toBe("POP");
  expect(router.state.location.search).toBe("?q=wild");
  expect(screen.getByLabelText("State")).toHaveValue("");
});

it("applies a typed search that was not sent when a select changes (#640)", async () => {
  const router = createMemoryRouter([{ path: "/", element: <Page /> }], {
    initialEntries: ["/?q=wild"],
  });
  render(<RouterProvider router={router} />);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: " gems " } });
  fireEvent.change(screen.getByLabelText("State"), {
    target: { value: "draft" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=gems&state=draft");
  });
  // The field shows exactly the search the results use.
  expect(screen.getByLabelText("Search")).toHaveValue("gems");
  expect(screen.getByLabelText("State")).toHaveValue("draft");
  // In this router (no loader) the search lands before the select, as if
  // Enter came first: Back shows the search alone, then the start. In the
  // app the select replaces the still-pending search: one entry.
  await act(() => router.navigate(-1));
  expect(router.state.location.search).toBe("?q=gems");
  expect(screen.getByLabelText("Search")).toHaveValue("gems");
  expect(screen.getByLabelText("State")).toHaveValue("");
  await act(() => router.navigate(-1));
  expect(router.state.location.search).toBe("?q=wild");
  expect(screen.getByLabelText("Search")).toHaveValue("wild");
});

it("applies a cleared search with a select change (#640)", async () => {
  const router = createMemoryRouter([{ path: "/", element: <Page /> }], {
    initialEntries: ["/?q=wild"],
  });
  render(<RouterProvider router={router} />);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: "" } });
  fireEvent.change(screen.getByLabelText("Kind"), {
    target: { value: "boost" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?kind=boost");
  });
  expect(screen.getByLabelText("Search")).toHaveValue("");
});

it("applies typing made while a search loads with a select change (#640)", async () => {
  const { router, land } = pending(["/"]);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: "wild" } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter rows" }));
  fireEvent.change(search, { target: { value: "wilder" } });
  fireEvent.change(screen.getByLabelText("Kind"), {
    target: { value: "boost" },
  });
  // The newer search replaces the loading one; the choice shows meanwhile.
  expect(
    new URLSearchParams(router.state.navigation.location?.search).toString(),
  ).toBe("q=wilder&kind=boost");
  expect(screen.getByLabelText("Kind")).toHaveValue("boost");
  land();
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=wilder&kind=boost");
  });
  expect(screen.getByLabelText("Search")).toHaveValue("wilder");
  expect(screen.getByLabelText("Kind")).toHaveValue("boost");
});

it("leaves the applied search alone when nothing new was typed (#640)", async () => {
  const router = createMemoryRouter([{ path: "/", element: <Page /> }], {
    initialEntries: ["/?q=gems"],
  });
  render(<RouterProvider router={router} />);
  // Only spaces differ from the applied search: nothing new to apply.
  fireEvent.change(await screen.findByLabelText("Search"), {
    target: { value: " gems " },
  });
  fireEvent.change(screen.getByLabelText("State"), {
    target: { value: "draft" },
  });
  await waitFor(() => {
    expect(router.state.location.search).toBe("?q=gems&state=draft");
  });
  expect(screen.getByLabelText("Search")).toHaveValue("gems");
  // One history entry: Back returns to the search alone.
  await act(() => router.navigate(-1));
  expect(router.state.location.search).toBe("?q=gems");
});

it("shows the choice while a cleared search replaces a loading one (#640)", async () => {
  const { router, land } = pending(["/"]);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: "wild" } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter rows" }));
  fireEvent.change(search, { target: { value: "" } });
  fireEvent.change(screen.getByLabelText("Kind"), {
    target: { value: "boost" },
  });
  expect(
    new URLSearchParams(router.state.navigation.location?.search).toString(),
  ).toBe("kind=boost");
  expect(screen.getByLabelText("Kind")).toHaveValue("boost");
  land();
  await waitFor(() => {
    expect(router.state.location.search).toBe("?kind=boost");
  });
  expect(screen.getByLabelText("Search")).toHaveValue("");
  expect(screen.getByLabelText("Kind")).toHaveValue("boost");
});
