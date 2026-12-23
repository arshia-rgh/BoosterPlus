import { afterEach, expect, it, vi } from "vitest";
import { showUser } from "../identity/api";
import { ArtworkPictureUpload } from "./picture-upload";
import { defaultDeps } from "./video-upload";

afterEach(() => {
  vi.unstubAllGlobals();
  delete document.body.dataset.portal;
});
/** The admin page shows one administrator; `person.id` is who is signed in. */
function start(status: number) {
  document.body.dataset.portal = "admin";
  const person = { id: "first-admin" };
  vi.stubGlobal(
    "fetch",
    vi.fn(() =>
      Promise.resolve(
        new Response(
          JSON.stringify({
            portal: "admin",
            user: {
              portal: "admin",
              id: person.id,
              email: "staff@example.test",
              display_name: "Staff",
              role: "administrator",
              staff_alias: "",
              suspended: false,
              mfa_enabled: true,
              notify_updates: true,
            },
            csrf_token: person.id.padEnd(48, "x"),
            google_enabled: false,
            google_linked: false,
            mfa_required: false,
            capabilities: ["admin"],
            terms_version: "test",
            terms_url: "/terms",
          }),
        ),
      ),
    ),
  );
  const refused = vi.fn();
  const leave = showUser({
    portal: "admin",
    id: "first-admin",
    refused,
    started: () => {},
  });
  const sentAs: (string | undefined)[] = [];
  const job = new ArtworkPictureUpload(
    new File(["png"], "cover.png", { type: "image/png" }),
    {
      ...defaultDeps,
      transport: ({ headers }) => {
        sentAs.push(headers["X-CSRF-Token"]?.replace(/x+$/, ""));
        // The other administrator signs in while the picture is on its way,
        // and the page has already switched to them.
        person.id = "second-admin";
        leave();
        return Promise.resolve({ status, body: "{}", retryAfter: null });
      },
    },
  );
  return { person, refused, leave, sentAs, job };
}
it("never sends a staff picture again as another administrator (#862)", async () => {
  const { refused, sentAs, job } = start(403);
  job.start();
  await vi.waitFor(() => {
    expect(refused).toHaveBeenCalled();
  });
  expect(sentAs).toEqual(["first-admin"]);
});
it("does not start a staff picture as another administrator (#862)", async () => {
  const { person, refused, leave, sentAs, job } = start(200);
  person.id = "second-admin";
  job.start();
  // The page switching away meanwhile does not change who started it.
  leave();
  await vi.waitFor(() => {
    expect(refused).toHaveBeenCalled();
  });
  expect(sentAs).toEqual([]);
});
