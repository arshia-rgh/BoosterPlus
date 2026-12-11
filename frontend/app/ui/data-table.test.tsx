import { I18nProvider } from "../i18n/provider";
import { act, fireEvent, render, screen, within } from "@testing-library/react";
import {
  createMemoryRouter,
  MemoryRouter,
  RouterProvider,
  useSearchParams,
} from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import {
  DataTable,
  TablePagination,
  useUrlSort,
  type Column,
} from "./data-table";

type Row = { id: string; name: string; total: number };
const rows: Row[] = [
  { id: "a", name: "Alpha", total: 30 },
  { id: "b", name: "Bravo", total: 10 },
  { id: "c", name: "Charlie", total: 20 },
];
const columns: Column<Row>[] = [
  { key: "name", header: "Name", cell: (row) => row.name },
  {
    key: "total",
    header: "Total",
    numeric: true,
    cell: (row) => `USD ${String(row.total)}`,
    sortValue: (row) => row.total,
  },
  { key: "note", header: "Note", cell: () => "Note", defaultHidden: true },
];
afterEach(() => {
  window.localStorage.clear();
});
function mount(
  props: Partial<Parameters<typeof DataTable<Row>>[0]> = {},
  entries = ["/list"],
) {
  const router = createMemoryRouter(
    [
      {
        path: "/list",
        element: (
          <DataTable<Row>
            id="test"
            label="Things"
            columns={columns}
            rows={rows}
            rowKey={(row) => row.id}
            rowName={(row) => row.name}
            rowLink={(row) => ({ to: `/list/${row.id}`, label: row.name })}
            empty={{ title: "Nothing yet", description: "Add one." }}
            {...props}
          />
        ),
      },
      { path: "/list/:id", element: <h1>Record</h1> },
      { path: "/edit/:id", element: <h1>Editor</h1> },
    ],
    { initialEntries: entries },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it("renders one link per row, numeric cells and a labelled scroll region", () => {
  mount();
  const region = screen.getByRole("region", { name: "Things" });
  const table = within(region).getByRole("table", { name: "Things" });
  expect(within(table).getAllByRole("row")).toHaveLength(4);
  expect(within(table).getByRole("link", { name: "Alpha" })).toHaveAttribute(
    "href",
    "/list/a",
  );
  const total = within(table).getByText("USD 30");
  expect(total).toHaveAttribute("data-numeric", "true");
  expect(total).toHaveAttribute("data-label", "Total");
  // A default-hidden column stays out until shown.
  expect(
    within(table).queryByRole("columnheader", { name: "Note" }),
  ).not.toBeInTheDocument();
});

it("sorts with aria-sort and toggles the direction", () => {
  mount();
  const header = screen.getByRole("columnheader", { name: /Total/ });
  expect(header).toHaveAttribute("aria-sort", "none");
  expect(
    screen.getByRole("columnheader", { name: "Name" }),
  ).not.toHaveAttribute("aria-sort");
  fireEvent.click(within(header).getByRole("button"));
  expect(header).toHaveAttribute("aria-sort", "ascending");
  const names = () =>
    screen
      .getAllByRole("link")
      .map((link) => link.textContent)
      .filter(Boolean);
  expect(names()).toEqual(["Bravo", "Charlie", "Alpha"]);
  fireEvent.click(within(header).getByRole("button"));
  expect(header).toHaveAttribute("aria-sort", "descending");
  expect(names()).toEqual(["Alpha", "Charlie", "Bravo"]);
});

it("switches density and column visibility, and remembers both", () => {
  mount();
  const compact = screen.getByRole("button", { name: "Compact" });
  const comfortable = screen.getByRole("button", { name: "Comfortable" });
  expect(compact).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(comfortable);
  expect(comfortable).toHaveAttribute("aria-pressed", "true");
  // Card #150: a density change saves no column choice, so a view's own
  // default hidden columns never carry into another view.
  expect(
    JSON.parse(window.localStorage.getItem("playora.table.test") ?? "{}"),
  ).toEqual({ density: "comfortable" });
  expect(document.querySelector(".data-table")).toHaveAttribute(
    "data-density",
    "comfortable",
  );
  fireEvent.click(screen.getByRole("button", { name: "Columns" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Note" }));
  expect(
    screen.getByRole("columnheader", { name: "Note" }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("checkbox", { name: "Total" }));
  expect(
    screen.queryByRole("columnheader", { name: /Total/ }),
  ).not.toBeInTheDocument();
  expect(
    JSON.parse(window.localStorage.getItem("playora.table.test") ?? "{}"),
  ).toEqual({
    density: "comfortable",
    columns: { note: true, total: false },
  });
});

it("offers row actions in a menu that closes with Escape", async () => {
  const onSelect = vi.fn();
  const router = mount({
    rowActions: (row) => [
      { label: "Edit", to: `/edit/${row.id}` },
      { label: "Flag", onSelect },
    ],
  });
  const button = screen.getByRole("button", { name: "Actions for Bravo" });
  expect(button).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(button);
  expect(button).toHaveAttribute("aria-expanded", "true");
  const menu = document.getElementById(
    button.getAttribute("aria-controls") ?? "",
  );
  expect(menu).toBeVisible();
  fireEvent.keyDown(within(menu as HTMLElement).getByRole("link"), {
    key: "Escape",
  });
  expect(button).toHaveAttribute("aria-expanded", "false");
  expect(button).toHaveFocus();
  fireEvent.click(button);
  fireEvent.click(
    within(menu as HTMLElement).getByRole("button", { name: "Flag" }),
  );
  expect(onSelect).toHaveBeenCalledOnce();
  fireEvent.click(button);
  await act(async () => {
    fireEvent.click(
      within(menu as HTMLElement).getByRole("link", { name: "Edit" }),
    );
    await Promise.resolve();
  });
  expect(router.state.location.pathname).toBe("/edit/b");
});

it("offers selection only with bulk actions", async () => {
  mount();
  expect(screen.queryByRole("checkbox", { name: /Select/ })).toBeNull();
  const run = vi.fn();
  document.body.innerHTML = "";
  mount({ bulkActions: [{ label: "Archive selected", run }] });
  expect(
    screen.queryByRole("region", { name: "Selected rows" }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole("checkbox", { name: "Select Alpha" }));
  fireEvent.click(screen.getByRole("checkbox", { name: "Select Charlie" }));
  const bar = screen.getByRole("region", { name: "Selected rows" });
  expect(bar).toHaveTextContent("2 rows selected");
  await act(async () => {
    fireEvent.click(
      within(bar).getByRole("button", { name: "Archive selected" }),
    );
    await Promise.resolve();
  });
  expect(run).toHaveBeenCalledWith(["a", "c"]);
  fireEvent.click(
    screen.getByRole("checkbox", { name: "Select all rows on this page" }),
  );
  expect(
    screen.getByRole("region", { name: "Selected rows" }),
  ).toHaveTextContent("3 rows selected");
});

it("uses skeleton rows for loading and PanelState for error and empty", () => {
  const retry = vi.fn();
  mount({ rows: null, loading: true });
  // Loading shows skeleton rows (03 §6.2) with a polite status.
  expect(screen.getByRole("status")).toHaveTextContent("Loading things");
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
  document.body.innerHTML = "";
  mount({ rows: null, error: "Server unavailable.", onRetry: retry });
  expect(
    screen.getByRole("heading", { name: "Things could not be loaded" }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
  document.body.innerHTML = "";
  mount({ rows: [] });
  expect(screen.getByRole("heading", { name: "Nothing yet" })).toBeVisible();
  expect(screen.queryByRole("table")).not.toBeInTheDocument();
});

function pager(entries: string[], count: number, next: string) {
  const router = createMemoryRouter(
    [
      {
        path: "/list",
        element: (
          <TablePagination
            count={count}
            next={next}
            noun={["order", "orders"]}
          />
        ),
      },
    ],
    { initialEntries: entries },
  );
  render(<RouterProvider router={router} />);
  return router;
}

it("numbers pages and keeps a truthful count line across cursors (§6.5)", async () => {
  const router = pager(["/list?state=open"], 50, "c2");
  expect(screen.getByRole("status")).toHaveTextContent(
    "Showing 1–50 orders; more on the next page",
  );
  expect(
    screen.getByText("Previous").closest("[aria-disabled]"),
  ).not.toBeNull();
  expect(screen.getByLabelText("Page 1")).toHaveAttribute(
    "aria-current",
    "page",
  );
  await act(async () => {
    fireEvent.click(screen.getByRole("link", { name: /Next/ }));
    await Promise.resolve();
  });
  const query = new URLSearchParams(router.state.location.search);
  expect(query.get("state")).toBe("open");
  expect(query.get("after")).toBe("c2");
  expect(query.get("offset")).toBe("50");
  document.body.innerHTML = "";
  pager([`/list?${query.toString()}`], 23, "");
  expect(screen.getByRole("status")).toHaveTextContent(
    "Showing 51–73 of 73 orders",
  );
  expect(screen.getByRole("link", { name: "Page 1" })).toHaveAttribute(
    "href",
    "/list?state=open",
  );
  expect(screen.getByRole("link", { name: /Previous/ })).toHaveAttribute(
    "href",
    "/list?state=open",
  );
  expect(screen.getByLabelText("Page 2")).toHaveAttribute(
    "aria-current",
    "page",
  );
  expect(screen.getByText("Next").closest("[aria-disabled]")).not.toBeNull();
});

it("shows only the count line when everything fits on one page", () => {
  pager(["/list"], 1, "");
  expect(screen.getByRole("status")).toHaveTextContent(
    "Showing 1–1 of 1 order",
  );
  expect(screen.queryByRole("list")).not.toBeInTheDocument();
});

it("keeps an open action and selected bulk control mounted when labels change language", () => {
  const view = (translated: boolean) => (
    <MemoryRouter>
      <I18nProvider locale={translated ? "ar" : "en"} resources={{}}>
        <DataTable<Row>
          id="locale-actions"
          label="Things"
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          rowName={(row) => row.name}
          rowLink={(row) => ({ to: `/list/${row.id}`, label: row.name })}
          rowActions={() => [
            { label: translated ? "تعديل" : "Edit", onSelect: () => undefined },
          ]}
          bulkActions={[
            { label: translated ? "أرشفة" : "Archive", run: () => undefined },
          ]}
          empty={{ title: "Empty", description: "No rows" }}
        />
      </I18nProvider>
    </MemoryRouter>
  );
  const { rerender } = render(view(false));
  fireEvent.click(screen.getByRole("checkbox", { name: "Select Alpha" }));
  const bulk = screen.getByRole("button", { name: "Archive" });
  fireEvent.click(screen.getByRole("button", { name: "Actions for Alpha" }));
  const action = screen.getByRole("button", { name: "Edit" });
  action.focus();
  rerender(view(true));
  expect(screen.getByRole("button", { name: "تعديل" })).toBe(action);
  expect(action).toHaveFocus();
  expect(screen.getByRole("button", { name: "أرشفة" })).toBe(bulk);
});

it("adds a compact card list for narrow screens when the table has a card (R-089, R-091)", () => {
  const { container } = render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            path: "/list",
            element: (
              <DataTable<Row>
                id="cards"
                label="Things"
                columns={columns}
                rows={rows}
                rowKey={(row) => row.id}
                rowName={(row) => row.name}
                rowLink={(row) => ({ to: `/list/${row.id}`, label: row.name })}
                empty={{ title: "Nothing yet", description: "Add one." }}
                card={(row) => ({
                  badge: <span>Open</span>,
                  lines: [`USD ${String(row.total)}`, "Second line"],
                })}
              />
            ),
          },
        ],
        { initialEntries: ["/list"] },
      )}
    />,
  );
  expect(container.querySelector("[data-cards]")).not.toBeNull();
  const cards = screen.getByRole("list", { name: "Things" });
  const items = within(cards).getAllByRole("listitem");
  expect(items).toHaveLength(3);
  // One link per card, to the same record as its row.
  expect(within(items[0] as HTMLElement).getAllByRole("link")).toHaveLength(1);
  expect(
    within(items[0] as HTMLElement).getByRole("link", { name: "Alpha" }),
  ).toHaveAttribute("href", "/list/a");
  expect(items[0]).toHaveTextContent("Open");
  expect(items[0]).toHaveTextContent("USD 30");
  expect(items[0]).toHaveTextContent("Second line");
});

it("has no card list without a card", () => {
  mount();
  expect(screen.queryByRole("list", { name: "Things" })).toBeNull();
});

it("keeps a card to one link (no row menu) and drops empty lines (round 9, G4/G6)", () => {
  render(
    <RouterProvider
      router={createMemoryRouter(
        [
          {
            path: "/list",
            element: (
              <DataTable<Row>
                id="cards-menu"
                label="Things"
                columns={columns}
                rows={rows}
                rowKey={(row) => row.id}
                rowName={(row) => row.name}
                rowLink={(row) => ({ to: `/list/${row.id}`, label: row.name })}
                rowActions={(row) => [
                  { label: `Shortcut ${row.name}`, to: `/edit/${row.id}` },
                ]}
                empty={{ title: "Nothing yet", description: "Add one." }}
                card={() => ({ lines: ["Shown", ""] })}
              />
            ),
          },
        ],
        { initialEntries: ["/list"] },
      )}
    />,
  );
  const card = within(
    screen.getByRole("list", { name: "Things" }),
  ).getAllByRole("listitem")[0] as HTMLElement;
  expect(within(card).getAllByRole("link")).toHaveLength(1);
  expect(within(card).queryAllByRole("button")).toHaveLength(0);
  expect(card.querySelectorAll(".data-table-card-line")).toHaveLength(1);
  // The table keeps its row menu.
  expect(
    within(screen.getByRole("table", { name: "Things" })).getAllByRole(
      "button",
      { name: /Actions for/ },
    ).length,
  ).toBeGreaterThan(0);
});

function ServerSorted({ wait }: { wait: boolean }) {
  const [params, setParams] = useSearchParams();
  const ordering = useUrlSort(
    params,
    setParams,
    { key: "total", direction: "descending" },
    ["total"],
  );
  const shown = wait && params.get("dir") === "asc" ? null : rows;
  return (
    <DataTable<Row>
      id="drop"
      label="Things"
      columns={columns.map((column) =>
        column.key === "total" ? { ...column, sortKey: "total" } : column,
      )}
      rows={shown}
      loading={shown === null}
      rowKey={(row) => row.id}
      rowName={(row) => row.name}
      rowLink={(row) => ({ to: `/list/${row.id}`, label: row.name })}
      empty={{ title: "Nothing yet", description: "Add one." }}
      serverSort={ordering}
    />
  );
}
it("drops a pending sort focus when the table leaves before its rows arrive (card #150)", async () => {
  const first = render(
    <MemoryRouter initialEntries={["/list"]}>
      <ServerSorted wait />
    </MemoryRouter>,
  );
  fireEvent.click(
    within(screen.getByRole("columnheader", { name: /Total/ })).getByRole(
      "button",
    ),
  );
  first.unmount();
  await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
  // Coming back to the same URL later must not pull focus to the header.
  render(
    <MemoryRouter initialEntries={["/list?sort=total&dir=asc"]}>
      <ServerSorted wait={false} />
    </MemoryRouter>,
  );
  await act(() => Promise.resolve());
  expect(
    within(screen.getByRole("columnheader", { name: /Total/ })).getByRole(
      "button",
    ),
  ).not.toHaveFocus();
});
