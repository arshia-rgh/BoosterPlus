import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import {
  createMemoryRouter,
  RouterProvider,
  useSearchParams,
} from "react-router";
import { expect, it } from "vitest";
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
      ]}
      // Like every caller: the next URL is built from this render's params.
      apply={(key, value) => {
        const next = new URLSearchParams(params);
        if (value) next.set(key, value);
        else next.delete(key);
        setParams(next);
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
  // The held choice still shows while the search loads.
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

it("keeps a held empty choice (All) while the search loads (#658)", async () => {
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

it("drops a held choice when Back replaces a pending search (#658)", async () => {
  const { router } = pending(["/?state=draft", "/"]);
  const search = await screen.findByLabelText("Search");
  fireEvent.change(search, { target: { value: "wild" } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter rows" }));
  fireEvent.change(screen.getByLabelText("State"), { target: { value: "" } });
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
});

it("does not release a held choice when Back lands on the same search (#658)", async () => {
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
