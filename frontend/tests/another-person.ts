import { vi } from "vitest";
import { get, peopleShown, post, showUser } from "../app/identity/api";

/**
 * Another tab signed someone else in: the real post() runs against a session
 * that is not the person this page shows (#862). Returns the writes it sends.
 */
export async function anotherPersonSignedIn() {
  const actual = await vi.importActual<typeof import("../app/identity/api")>(
    "../app/identity/api",
  );
  const writes = vi.fn<(url: string) => void>();
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === "POST") writes(url);
      return Promise.resolve(
        new Response(
          JSON.stringify({
            portal: "customer",
            user: {
              portal: "customer",
              id: "someone-else",
              email: "other@example.test",
              display_name: "Other",
              role: "customer",
              staff_alias: "",
              suspended: false,
              mfa_enabled: false,
              notify_updates: true,
            },
            csrf_token: "a".repeat(64),
            google_enabled: false,
            google_linked: false,
            mfa_required: false,
            capabilities: ["account"],
            terms_version: "test",
            terms_url: "/terms",
          }),
        ),
      );
    }),
  );
  vi.mocked(post).mockImplementation(actual.post);
  return writes;
}

/**
 * The real get() and post() against a session whose person can change, as when
 * another tab signs someone in (#862). `answer` serves everything else.
 */
export async function liveSession(
  portal: "customer" | "admin",
  answer: (url: string) => unknown,
) {
  const actual = await vi.importActual<typeof import("../app/identity/api")>(
    "../app/identity/api",
  );
  const live = {
    /** Empty while nobody is signed in: writes are refused. */
    id: "first-person",
    /** The next session read fails, as when the connection drops. */
    offline: false,
    /** Every write, as "person path". */
    writes: [] as string[],
  };
  const reply = (value: unknown) =>
    Promise.resolve(new Response(JSON.stringify(value)));
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        if (!live.id)
          return Promise.resolve(new Response("{}", { status: 401 }));
        live.writes.push(`${live.id} ${url}`);
      }
      if (!url.endsWith("/session")) return reply(answer(url));
      if (live.offline) return Promise.reject(new TypeError("Offline"));
      return reply({
        portal,
        user: live.id
          ? {
              portal,
              id: live.id,
              email: `${live.id}@example.test`,
              display_name: live.id,
              role: portal === "admin" ? "administrator" : "customer",
              staff_alias: "",
              suspended: false,
              mfa_enabled: portal === "admin",
              notify_updates: true,
            }
          : null,
        csrf_token: "a".repeat(64),
        google_enabled: false,
        google_linked: false,
        mfa_required: false,
        capabilities: [portal === "admin" ? "admin" : "account"],
        terms_version: "v1",
        terms_url: "/terms",
      });
    }),
  );
  vi.mocked(get).mockImplementation(actual.get);
  vi.mocked(post).mockImplementation(actual.post);
  return live;
}

/** Whether the staff page on screen says that its actions move money (#862). */
export function movesMoney() {
  const refused = vi.fn<(money: boolean) => void>();
  const release = showUser({
    portal: "admin",
    id: null,
    refused,
    started: () => {},
  });
  for (const user of peopleShown("admin")) user.refused(false);
  release();
  return refused.mock.calls[0]?.[0];
}
