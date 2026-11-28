import { act, fireEvent, render, screen } from "@testing-library/react";
import {
  createMemoryRouter,
  Link,
  MemoryRouter,
  RouterProvider,
} from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { useRef } from "react";
import { get } from "../identity/api";
import {
  AccountRequest,
  useWantedAccounts,
  WantedAccounts,
  WantedTeaser,
  type WantedPublic,
} from "./wanted";
import { WantedAccountsAdmin, wantedIssues } from "./wanted-admin";

vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
  vi.unstubAllGlobals();
});

function Harness() {
  const wanted = useWantedAccounts("mobile-legends");
  const section = useRef<HTMLElement>(null);
  return (
    <MemoryRouter>
      <p>{wanted.items.length > 0 && <WantedTeaser section={section} />}</p>
      {wanted.settled &&
        (wanted.items.length ? (
          <WantedAccounts
            slug="mobile-legends"
            items={wanted.items}
            section={section}
          />
        ) : (
          <AccountRequest slug="mobile-legends" />
        ))}
    </MemoryRouter>
  );
}
const items: WantedPublic["items"] = [
  {
    id: "00000000-0000-4000-8000-000000004801",
    title: "<b>Mythical Glory</b> account",
    description:
      "Europe.\n<script>alert(1)</script> **bold** https://example.test",
  },
];

it("renders staff text literally with one sell action", async () => {
  vi.mocked(get).mockResolvedValue({ items });
  const { container } = render(<Harness />);
  const section = await screen.findByRole("region", {
    name: "Wanted accounts",
  });
  expect(get).toHaveBeenCalledWith(
    "/games/mobile-legends/wanted-accounts",
    expect.anything(),
    "customer",
  );
  expect(
    screen.getByRole("heading", {
      level: 3,
      name: "<b>Mythical Glory</b> account",
    }),
  ).toBeVisible();
  expect(container.querySelector("b, script")).toBeNull();
  const links = [...section.querySelectorAll("a")];
  expect(links.map((link) => link.textContent)).toEqual([
    "Sell your account",
    "Request an account",
  ]);
  expect(
    screen.getByRole("link", { name: "Sell your account" }),
  ).toHaveAttribute("href", "/sell/new?slug=mobile-legends");
  expect(
    screen.getByRole("link", { name: "Request an account" }),
  ).toHaveAttribute("href", "/support?account_request=mobile-legends");
  expect(section).toHaveTextContent(
    "Looking for a different account? Message our team with what you want to buy.",
  );
  expect(section.textContent).not.toMatch(/\$|USD|price|guarantee|instant/i);
});

it("focuses the section from the teaser and honours reduced motion", async () => {
  vi.mocked(get).mockResolvedValue({ items });
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  const scroll = vi.fn();
  Element.prototype.scrollIntoView = scroll;
  render(<Harness />);
  const teaser = await screen.findByRole("link", { name: "Wanted accounts ↓" });
  fireEvent.click(teaser);
  expect(screen.getByRole("region", { name: "Wanted accounts" })).toHaveFocus();
  expect(scroll).toHaveBeenCalledWith({ block: "start", behavior: "auto" });
});

it("renders nothing while the wanted read is loading", async () => {
  vi.mocked(get).mockImplementation(() => new Promise(() => {}));
  const { container } = render(<Harness />);
  await act(async () => {
    await Promise.resolve();
  });
  expect(container.querySelector("section, a")).toBeNull();
});

for (const [name, setup] of [
  ["empty", () => Promise.resolve({ items: [] })],
  ["failed", () => Promise.reject(new Error("offline"))],
] as const)
  it(`offers only the account request when the wanted read is ${name}`, async () => {
    vi.mocked(get).mockImplementation(setup);
    const { container } = render(<Harness />);
    const request = await screen.findByRole("region", {
      name: "Looking for a specific account?",
    });
    expect(request).toHaveTextContent(
      "Message our team with what you want to buy.",
    );
    expect(
      screen.getByRole("link", { name: "Request an account" }),
    ).toHaveAttribute("href", "/support?account_request=mobile-legends");
    expect(container.querySelector("#wanted-accounts")).toBeNull();
    expect(
      screen.queryByRole("link", { name: "Wanted accounts ↓" }),
    ).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(request.textContent).not.toMatch(/\$|USD|price|guarantee|instant/i);
  });

it("keeps the pending staff destination when the wanted game lookup finishes", async () => {
  const game = {
    id: "1",
    slug: "mobile-legends",
    name: "Mobile Legends",
    archived: false,
  };
  let finishCatalog = () => {};
  let finishDestination = () => {};
  const catalog = new Promise<{ games: (typeof game)[]; next: string }>(
    (resolve) => {
      finishCatalog = () => {
        resolve({ games: [game], next: "" });
      };
    },
  );
  const destination = new Promise<null>((resolve) => {
    finishDestination = () => {
      resolve(null);
    };
  });
  vi.mocked(get).mockImplementation((path) =>
    path.startsWith("/admin/catalog/")
      ? catalog
      : Promise.resolve({ items: [] }),
  );
  const router = createMemoryRouter(
    [
      {
        path: "/admin/wanted-accounts",
        element: (
          <>
            <Link to="/admin/submissions">Submissions</Link>
            <WantedAccountsAdmin />
          </>
        ),
      },
      {
        path: "/admin/submissions",
        loader: () => destination,
        element: <h1>Submissions</h1>,
      },
    ],
    { initialEntries: ["/admin/wanted-accounts"] },
  );
  render(<RouterProvider router={router} />);
  fireEvent.click(screen.getByRole("link", { name: "Submissions" }));
  expect(router.state.navigation.location?.pathname).toBe("/admin/submissions");
  await act(async () => {
    finishCatalog();
    await catalog;
  });
  await act(async () => {
    finishDestination();
    await destination;
  });
  expect(router.state.location.pathname).toBe("/admin/submissions");
  expect(screen.getByRole("heading", { name: "Submissions" })).toBeVisible();
});

it("validates admin text with the published limits", () => {
  expect(
    wantedIssues({ title: "Legend", description: "", visible: true }),
  ).toEqual([]);
  expect(
    wantedIssues({
      title: "  ",
      description: "a\nb\nc\nd\ne\nf",
      visible: true,
    }).map((issue) => issue.path),
  ).toEqual(["title", "description"]);
  expect(
    wantedIssues({
      title: "é".repeat(80),
      description: "ü".repeat(300),
      visible: false,
    }),
  ).toEqual([]);
  expect(
    wantedIssues({
      title: "é".repeat(81),
      description: "a\r\nb",
      visible: false,
    }).map((issue) => issue.message),
  ).toEqual(["Enter a title of 1–80 characters."]);
});
