import "../../tests/dialog";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { useLayoutEffect } from "react";
import {
  MemoryRouter,
  useLocation,
  useNavigate,
  useNavigationType,
} from "react-router";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { get, query, sessionSchema, userSchema } from "../identity/api";
import { AuthorizedIdentity, IdentityFrame } from "../identity/frame";
import Identity from "../identity/identity";
import { notifySession } from "../identity/portal";
import { PageHeader, PageTitleProvider } from "../ui/page-header";
import { z } from "../validation";
import Directory from "./directory";
import AdminShell from "./shell";
import { recallSearch, rememberSearch } from "./directory-search";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  get: vi.fn(),
  query: vi.fn(),
}));
const id = "6f1c2a52-8d0e-4c7b-9a51-3f1e2d4c5b6a";
const person = {
  ...userSchema.parse({
    id,
    portal: "customer",
    email: "jane@example.test",
    display_name: "Jane",
    staff_alias: "",
    role: "customer",
    suspended: false,
    mfa_enabled: false,
    notify_updates: true,
  }),
  order_count: 0,
  last_order_at: null,
};
beforeEach(() => {
  shown.length = 0;
  vi.mocked(get).mockImplementation((path) =>
    Promise.resolve(
      path.endsWith("/sessions")
        ? { sessions: [] }
        : { users: [person], next: "page-two" },
    ),
  );
  vi.mocked(query).mockResolvedValue({ users: [person], next: "page-two" });
});
afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllGlobals();
  sessionStorage.clear();
});
/** Every address the browser showed, even for a moment, and how it got there. */
const shown: string[] = [];
/** The address bar, and the browser's Back. */
function Address() {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const how = useNavigationType();
  useLayoutEffect(() => {
    shown.push(`${how} ${pathname}${search}`);
  }, [how, pathname, search]);
  return (
    <>
      <output aria-label="Address">{pathname + search}</output>
      <button onClick={() => void navigate(-1)}>History back</button>
    </>
  );
}
function open(address = "/admin/customers", actor = "staff") {
  return render(
    <MemoryRouter initialEntries={[address]}>
      <AuthorizedIdentity.Provider
        value={{
          session: sessionSchema.parse({
            user: { ...person, id: actor, portal: "admin", role: "owner" },
            portal: "admin",
            csrf_token: "a".repeat(64),
            google_enabled: false,
            google_linked: false,
            mfa_required: false,
            capabilities: ["admin", "owner"],
            terms_version: "test",
            terms_url: "/terms",
          }),
          refresh: async () => {},
        }}
      >
        <PageTitleProvider>
          <PageHeader title="Customers" afterSlot />
          <Address />
          <Directory audience="customer" />
        </PageTitleProvider>
      </AuthorizedIdentity.Provider>
    </MemoryRouter>,
  );
}
const address = () => screen.getByLabelText("Address").textContent;
const box = () =>
  screen.getByLabelText("Search email, display name or full user ID");
async function search(text: string) {
  const before = address();
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.submit(screen.getByRole("search", { name: "Filter this list" }));
  await waitFor(() => {
    expect(address()).not.toBe(before);
  });
  await screen.findAllByRole("link", { name: /Manage access/ });
}
const sent = () =>
  vi
    .mocked(query)
    .mock.calls.map(
      ([, body]) => (JSON.parse(body) as { search: string }).search,
    );

it("keeps a typed email out of the address, the row links and the request's address (#846)", async () => {
  open();
  await screen.findAllByRole("link", { name: /Manage access/ });
  await search("jane@example.test");
  expect(address()).toMatch(/^\/admin\/customers\?search=typed-[0-9a-f]{8}$/);
  expect(box()).toHaveValue("jane@example.test");
  for (const link of screen.getAllByRole("link"))
    expect(link.getAttribute("href")).not.toMatch(/jane|%40|@/i);
  expect(shown).toHaveLength(2);
  expect(shown.join()).not.toMatch(/jane/i);
  expect(sent()).toEqual(["jane@example.test"]);
  expect(vi.mocked(query).mock.calls[0]?.[0]).toBe("/admin/users/search");
  for (const [path] of vi.mocked(get).mock.calls)
    expect(path).not.toMatch(/jane/i);
});
it("keeps the search on Back, after a reload and when a record opens (#846)", async () => {
  const page = open();
  await screen.findAllByRole("link", { name: /Manage access/ });
  await search("Jane");
  const first = address();
  await search("Janet");
  fireEvent.click(screen.getByRole("button", { name: "History back" }));
  await waitFor(() => {
    expect(box()).toHaveValue("Jane");
  });
  expect(address()).toBe(first);
  // A reload starts fresh code with only what the tab stored.
  vi.resetModules();
  const fresh = await import("./directory-search");
  const value = new URLSearchParams(first.split("?")[1]).get("search") ?? "";
  expect(fresh.recallSearch("staff", value)).toBe("Jane");
  page.unmount();
  open(first);
  await screen.findAllByRole("link", { name: /Manage access/ });
  expect(box()).toHaveValue("Jane");
  const link = screen.getAllByRole("link", { name: /Manage access/ })[0];
  if (!link) throw new Error("Missing row link");
  fireEvent.click(link);
  await screen.findByRole("dialog", { name: "Manage access" });
  expect(box()).toHaveValue("Jane");
  expect(address()).not.toMatch(/jane/i);
});
it("opens a copied address without the typed text, and its record by ID (#846)", async () => {
  const page = open("/admin/customers?search=typed-0123abcd&state=active");
  await screen.findAllByRole("link", { name: /Manage access/ });
  expect(box()).toHaveValue("");
  expect(get).toHaveBeenCalledWith(
    "/admin/users?search=&state=active&role=&portal_filter=customer&after=",
    expect.anything(),
    expect.anything(),
  );
  page.unmount();
  open(`/admin/customers?search=typed-0123abcd&access=${id}`);
  await screen.findByRole("dialog", { name: "Manage access" });
  expect(get).toHaveBeenCalledWith(
    `/admin/users?search=${id}&state=&role=&portal_filter=customer&after=`,
    expect.anything(),
    expect.anything(),
  );
});
it("takes the text out of an old bookmark's address and keeps its search (#846)", async () => {
  open("/admin/customers?search=jane%40example.test");
  await waitFor(() => {
    expect(address()).toMatch(/\?search=typed-[0-9a-f]{8}$/);
  });
  expect(box()).toHaveValue("jane@example.test");
  expect(new Set(sent())).toEqual(new Set(["jane@example.test"]));
  // Replaced, so Back does not lead to the text either.
  expect(shown.map((entry) => entry.split(" ")[0])).toEqual(["POP", "REPLACE"]);
});
it("starts the full list at page 1 when a copied page-2 link has no text (#846)", async () => {
  const page = open(
    "/admin/customers?search=typed-0123abcd&state=active&after=cursor-of-jane&offset=50&pages=0.",
  );
  await waitFor(() => {
    expect(address()).toBe("/admin/customers?state=active");
  });
  for (const [path] of vi.mocked(get).mock.calls)
    expect(path).not.toContain("cursor-of-jane");
  page.unmount();
  // The record it opens is still found by ID; closing it leaves the full list.
  open(
    `/admin/customers?search=typed-0123abcd&after=cursor-of-jane&offset=50&access=${id}`,
  );
  const dialog = await screen.findByRole("dialog", { name: "Manage access" });
  expect(address()).toBe(`/admin/customers?search=typed-0123abcd&access=${id}`);
  fireEvent.click(within(dialog).getByText("Close"));
  await waitFor(() => {
    expect(address()).toBe("/admin/customers");
  });
});
it("sends the text in the body only, and forgets it on sign-out (#846)", async () => {
  const actual =
    await vi.importActual<typeof import("../identity/api")>("../identity/api");
  const requests = vi.fn<(url: string, init?: RequestInit) => void>();
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      requests(url, init);
      return Promise.resolve(
        url.endsWith("/session")
          ? new Response(
              JSON.stringify({
                user: null,
                portal: "admin",
                csrf_token: "c".repeat(64),
                google_enabled: false,
                google_linked: false,
                mfa_required: false,
                capabilities: ["admin"],
                terms_version: "test",
                terms_url: "/terms",
              }),
            )
          : init?.method === "POST" && url.endsWith("/logout")
            ? new Response(null, { status: 204 })
            : new Response(JSON.stringify({ users: [], next: "" })),
      );
    }),
  );
  const body = JSON.stringify({ search: "jane@example.test" });
  await actual.query("/admin/users/search", body, z.unknown(), "admin");
  for (const [url] of requests.mock.calls) expect(url).not.toMatch(/jane/i);
  const [url, init] = requests.mock.lastCall ?? [];
  expect(url).toMatch(/\/admin\/users\/search$/);
  expect(init).toMatchObject({ method: "POST", body });
  expect(new Headers(init?.headers).get("X-CSRF-Token")).toBe("c".repeat(64));

  // The staff shell is on every admin page, also after a reload.
  render(
    <MemoryRouter>
      <AdminShell
        title="Overview"
        session={await actual.get("/auth/session", sessionSchema, "admin")}
      >
        <main />
      </AdminShell>
    </MemoryRouter>,
  );
  sessionStorage.setItem("other", "kept");
  const value = rememberSearch("staff", "jane@example.test");
  expect(recallSearch("staff", value)).toBe("jane@example.test");
  history.replaceState(null, "", "/admin");
  await actual.command("/auth/logout", {}, "admin");
  history.replaceState(null, "", "/");
  expect(recallSearch("staff", value)).toBeNull();
  expect(Object.keys(sessionStorage)).toEqual(["other"]);
  vi.unstubAllGlobals();
});
const signedIn = (user: string | null) =>
  sessionSchema.parse({
    user: user && { ...person, id: user, portal: "admin", role: "owner" },
    portal: "admin",
    csrf_token: "a".repeat(64),
    google_enabled: false,
    google_linked: false,
    mfa_required: false,
    capabilities: user ? ["admin", "owner"] : [],
    terms_version: "test",
    terms_url: "/terms",
  });
const staffPage = (
  <MemoryRouter initialEntries={["/admin"]}>
    <IdentityFrame value={AdminShell}>
      <Identity title="Overview" capability="admin">
        <p>Ready</p>
      </Identity>
    </IdentityFrame>
  </MemoryRouter>
);
it("forgets the text once the session is gone or someone else's, not on a failed read (#846)", async () => {
  let read = () => Promise.resolve(signedIn("staff"));
  vi.mocked(get).mockImplementation((path) =>
    path === "/auth/session"
      ? read()
      : Promise.reject(new Error("not in this test")),
  );
  const first = render(staffPage);
  await screen.findByText("Ready");
  let value = "";
  const type = () => {
    value = rememberSearch("staff", "jane@example.test");
  };
  const again = async (next: typeof read, learn: () => void) => {
    read = next;
    const before = vi.mocked(get).mock.calls.length;
    act(learn);
    await waitFor(() => {
      expect(vi.mocked(get).mock.calls.length).toBeGreaterThan(before);
    });
    await act(() => new Promise((done) => setTimeout(done)));
  };
  const refocus = () => window.dispatchEvent(new Event("focus"));
  const kept = () => recallSearch("staff", value);

  type();
  // Their next page, or a reload.
  first.unmount();
  const { container } = render(staffPage);
  await screen.findByText("Ready");
  expect(kept()).toBe("jane@example.test");
  await again(() => Promise.reject(new Error("offline")), refocus);
  expect(screen.queryByText("Ready")).not.toBeInTheDocument();
  expect(kept()).toBe("jane@example.test");
  // Another tab signed in as someone else.
  await again(() => Promise.resolve(signedIn("other-staff")), refocus);
  expect(kept()).toBeNull();
  expect(sessionStorage).toHaveLength(0);

  await again(() => Promise.resolve(signedIn("staff")), refocus);
  type();
  // A request on the page was answered 401.
  await again(
    () => Promise.resolve(signedIn(null)),
    () => {
      notifySession("admin");
    },
  );
  expect(kept()).toBeNull();
  expect(sessionStorage).toHaveLength(0);
  expect(container).not.toHaveTextContent("Ready");
});
it("forgets the text when a list request is what finds someone else signed in (#846, #862)", async () => {
  const real =
    await vi.importActual<typeof import("../identity/api")>("../identity/api");
  let user = "staff";
  vi.stubGlobal("fetch", (input: Request | string) =>
    Promise.resolve(
      Response.json(
        (typeof input === "string" ? input : input.url).includes("/session")
          ? signedIn(user)
          : { users: [], next: "" },
      ),
    ),
  );
  vi.mocked(get).mockImplementation((path, ...rest) =>
    path === "/auth/session"
      ? real.get(path, ...rest)
      : Promise.reject(new Error("not in this test")),
  );
  render(staffPage);
  await screen.findByText("Ready");
  const value = rememberSearch("staff", "jane@example.test");
  const search = () =>
    act(() => real.query("/admin/users/search", "{}", z.unknown(), "admin"));
  await search();
  expect(recallSearch("staff", value)).toBe("jane@example.test");
  // Another tab signs in as someone else; nothing tells this one.
  user = "other-staff";
  await search();
  await waitFor(() => {
    expect(recallSearch("staff", value)).toBeNull();
  });
  expect(sessionStorage).toHaveLength(0);
});
it("keeps a full account ID in the address (#846)", async () => {
  open();
  await screen.findAllByRole("link", { name: /Manage access/ });
  await search(id);
  expect(address()).toBe(`/admin/customers?search=${id}`);
  expect(query).not.toHaveBeenCalled();
});
it("does not show one person's search to another in the same tab (#846)", async () => {
  const page = open();
  await screen.findAllByRole("link", { name: /Manage access/ });
  await search("jane@example.test");
  const link = address();
  page.unmount();
  open(link, "other-staff");
  await screen.findAllByRole("link", { name: /Manage access/ });
  expect(box()).toHaveValue("");
});
