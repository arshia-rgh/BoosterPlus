import "../../tests/dialog";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createBrowserRouter, RouterProvider } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import { emptyConfiguration, emptyField } from "../catalog/model";
import { useResource } from "../orders/resource";
import { NewSubmission } from "./pages";
import type { Submission } from "./model";

// Keep the real API post/session bootstrap and browser route guard. Catalog
// reads are fixed fixtures; fetch controls the two mutations and their timing.
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));

const draftID = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const initialAddress = "/sell/new?slug=review-game";
const notes = "Keep these entered notes for retry";
const session = {
  portal: "customer",
  user: null,
  csrf_token: "a".repeat(64),
  google_enabled: false,
  google_linked: false,
  mfa_required: false,
  capabilities: [],
  terms_version: "test",
  terms_url: "/terms",
};
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function submission(): Submission {
  const configuration = emptyConfiguration("Review game");
  configuration.intake = {
    name: "Review game intake",
    description: "Private review",
    fields: [
      {
        ...emptyField("region"),
        key: "region",
        label: "Region",
        type: "short_text",
        max_length: 80,
        stage: "order",
        required: true,
      },
    ],
    rules: [],
  };
  return {
    submission: {
      id: draftID,
      version: 1,
      title: "Private review title",
      game: "Review game",
      slug: "mobile-legends",
      state: "draft",
      created_at: "2026-09-10T00:00:00Z",
      updated_at: "2026-09-10T00:00:00Z",
    },
    offer: {
      id: "release",
      game_id: "game",
      slug: "review-game",
      version: 1,
      paused: false,
      created_at: "2026-09-10T00:00:00Z",
      configuration,
    },
    answers: {},
    ownership_notes: "",
    ownership_declared: false,
    ownership_statement: "authority",
    note: "",
    conversation_id: "thread",
    media: [],
  };
}
const json = (value: unknown, status = 200) =>
  new Response(JSON.stringify(value), { status });
const routers: ReturnType<typeof createBrowserRouter>[] = [];
const settle: (() => Promise<void>)[] = [];
afterEach(async () => {
  cleanup();
  await act(async () => {
    await Promise.all(settle.splice(0).map((finish) => finish()));
  });
  for (const router of routers.splice(0)) router.dispose();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  window.history.replaceState({}, "", "/");
});

async function setup({
  failEdit = false,
  pauseEdit = false,
  pauseCreate = false,
} = {}) {
  const created = submission();
  const edited = {
    ...created,
    submission: { ...created.submission, version: 2 },
    answers: { region: "Europe" },
    ownership_notes: notes,
  };
  const bootstrap = deferred<Response>();
  const createResponse = deferred<Response>();
  const editResponse = deferred<Response>();
  settle.push(async () => {
    bootstrap.resolve(json(session));
    createResponse.resolve(json(created));
    editResponse.resolve(json(edited));
    await Promise.all([
      bootstrap.promise,
      createResponse.promise,
      editResponse.promise,
    ]);
  });
  let sessions = 0,
    edits = 0;
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.startsWith("/catalog/games?")
      ? { games: [], next: "" }
      : path.startsWith("/submissions/")
        ? created
        : created.offer,
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
  const fetcher = vi.fn(
    (url: string, options?: RequestInit): Promise<Response> => {
      if (url.endsWith("/session")) {
        sessions++;
        return sessions === 2
          ? bootstrap.promise
          : Promise.resolve(json(session));
      }
      if (url === "/api/v1/submissions" && options?.method === "POST")
        return pauseCreate
          ? createResponse.promise
          : Promise.resolve(json(created));
      if (
        url === `/api/v1/submissions/${draftID}/edit` &&
        options?.method === "POST"
      ) {
        edits++;
        if (pauseEdit) return editResponse.promise;
        return Promise.resolve(
          failEdit && edits === 1
            ? json(
                {
                  code: "submission_invalid",
                  issues: [
                    { path: "ownership_notes", message: "Review these notes." },
                  ],
                },
                422,
              )
            : json(edited),
        );
      }
      if (url.includes("/conversations/"))
        return Promise.resolve(json({ messages: [], next: 0, latest: 0 }));
      throw new Error(`Unexpected request: ${url}`);
    },
  );
  vi.stubGlobal("fetch", fetcher);
  window.history.replaceState({}, "", initialAddress);
  const router = createBrowserRouter([
    {
      path: "/sell/new",
      loader: async () => {
        await Promise.resolve();
        return null;
      },
      element: <NewSubmission />,
    },
  ]);
  routers.push(router);
  const view = render(<RouterProvider router={router} />);
  fireEvent.change(
    await screen.findByLabelText("Title for your listing (required)"),
    {
      target: { value: created.submission.title },
    },
  );
  fireEvent.change(screen.getByLabelText("Region (required)"), {
    target: { value: "Europe" },
  });
  fireEvent.change(screen.getByLabelText("Seller notes (optional)"), {
    target: { value: notes },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save and add photos" }));
  const mutations = () =>
    fetcher.mock.calls.filter(([, options]) => options?.method === "POST");
  return {
    ...view,
    router,
    fetcher,
    mutations,
    created,
    edited,
    bootstrap,
    createResponse,
    editResponse,
    sessions: () => sessions,
  };
}

it("keeps the address stable through the initial edit bootstrap, then opens media", async () => {
  const f = await setup();
  await waitFor(() => {
    expect(f.sessions()).toBe(2);
  });
  const addressDuringBootstrap =
    window.location.pathname + window.location.search;
  expect(f.mutations().map(([url]) => url)).toEqual(["/api/v1/submissions"]);
  await act(async () => {
    f.bootstrap.resolve(json(session));
    await f.bootstrap.promise;
  });
  expect(
    await screen.findByRole("heading", { name: "Required uploads" }),
  ).toBeVisible();
  expect(addressDuringBootstrap).toBe(initialAddress);
  await waitFor(() => {
    expect(window.location.search).toBe(
      `?slug=review-game&draft=${draftID}&step=media`,
    );
  });
  expect(f.router.state.navigation.state).toBe("idle");
  expect(f.mutations().map(([url]) => url)).toEqual([
    "/api/v1/submissions",
    `/api/v1/submissions/${draftID}/edit`,
  ]);
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});

it("records a created draft after edit failure and retries its details without recreating", async () => {
  const f = await setup({ failEdit: true });
  await waitFor(() => {
    expect(f.sessions()).toBe(2);
  });
  await act(async () => {
    f.bootstrap.resolve(json(session));
    await f.bootstrap.promise;
  });
  expect(await screen.findByText("Review these notes.")).toBeVisible();
  await waitFor(() => {
    expect(window.location.search).toBe(
      `?slug=review-game&draft=${draftID}&step=account`,
    );
  });
  expect(screen.getByLabelText("Seller notes (optional)")).toHaveValue(notes);
  expect(screen.getByLabelText("Region (required)")).toHaveValue("Europe");
  fireEvent.click(screen.getByRole("button", { name: /^Retry$/ }));
  expect(
    await screen.findByRole("heading", { name: "Required uploads" }),
  ).toBeVisible();
  await waitFor(() => {
    expect(window.location.search).toBe(
      `?slug=review-game&draft=${draftID}&step=media`,
    );
  });
  const calls = f.mutations();
  expect(calls.map(([url]) => url)).toEqual([
    "/api/v1/submissions",
    `/api/v1/submissions/${draftID}/edit`,
    `/api/v1/submissions/${draftID}/edit`,
  ]);
  expect(
    calls.slice(1).map(([, options]) => {
      if (typeof options?.body !== "string")
        throw new Error("Expected JSON request body");
      return JSON.parse(options.body) as unknown;
    }),
  ).toEqual(
    Array(2).fill({
      version: 1,
      title: "Private review title",
      answers: { region: "Europe" },
      ownership_notes: notes,
      ownership_declared: false,
      ownership_statement: "authority",
    }),
  );
});

it("keeps genuine navigation cancellation during the initial edit bootstrap", async () => {
  const f = await setup();
  await waitFor(() => {
    expect(f.sessions()).toBe(2);
  });
  window.history.replaceState({}, "", "/account?section=settings");
  await act(async () => {
    f.bootstrap.resolve(json(session));
    await f.bootstrap.promise;
  });
  expect(window.location.pathname + window.location.search).toBe(
    "/account?section=settings",
  );
  expect(f.mutations().map(([url]) => url)).toEqual(["/api/v1/submissions"]);
  expect(
    screen.queryByRole("heading", { name: "Required uploads" }),
  ).not.toBeInTheDocument();
});

it("does not start the initial edit or redirect after navigation during creation", async () => {
  const f = await setup({ pauseCreate: true });
  await waitFor(() => {
    expect(f.mutations()).toHaveLength(1);
  });
  window.history.replaceState({}, "", "/account");
  await act(async () => {
    f.createResponse.resolve(json(f.created));
    await f.createResponse.promise;
  });
  expect(window.location.pathname).toBe("/account");
  expect(f.sessions()).toBe(1);
  expect(f.mutations()).toHaveLength(1);
});

it("does not synchronize the draft address after its host unmounts", async () => {
  const f = await setup({ pauseEdit: true });
  await waitFor(() => {
    expect(f.sessions()).toBe(2);
  });
  await act(async () => {
    f.bootstrap.resolve(json(session));
    await f.bootstrap.promise;
  });
  await waitFor(() => {
    expect(f.mutations()).toHaveLength(2);
  });
  f.unmount();
  await act(async () => {
    f.editResponse.resolve(json(f.edited));
    await f.editResponse.promise;
  });
  expect(window.location.pathname + window.location.search).toBe(
    initialAddress,
  );
  expect(f.router.state.location.search).toBe("?slug=review-game");
});
