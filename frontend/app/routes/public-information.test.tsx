import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { afterEach, expect, it, vi } from "vitest";
import Policy, { loader as policyLoader } from "./policy";
import Information, { loader as infoLoader } from "./how-it-works";
import { defaultHome } from "../site/model";
import PolicyDocument from "../site/policy-document";

afterEach(() => {
  vi.useRealTimers();
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
function reply(data: unknown) {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockImplementation(() =>
        Promise.resolve(new Response(JSON.stringify(data))),
      ),
  );
}
const legal = {
  kind: "legal",
  version: 2,
  release_id: "release",
  label: "approved-v2",
  data: {
    text: "Approved account terms for qualification.",
    sections: [
      {
        kind: "privacy",
        title: "Privacy policy",
        text: "Owner-published privacy policy for isolated qualification.",
      },
    ],
  },
  updated_at: "2026-09-28T00:00:00Z",
};
it("reads only published policy sections and preserves requested version navigation", async () => {
  vi.useFakeTimers({ now: new Date("2026-11-15T12:00:00Z"), toFake: ["Date"] });
  reply(legal);
  const data = await policyLoader({
    request: new Request(
      "https://example.test/policies/privacy?version=approved-v1",
    ),
    params: { kind: "privacy" },
  });
  render(<Policy loaderData={data} />, { wrapper: MemoryRouter });
  expect(screen.getByRole("heading", { name: "Privacy policy" })).toBeVisible();
  const crumbs = screen.getByRole("navigation", { name: "Breadcrumb" });
  expect(crumbs).toHaveTextContent("Terms and policies/Privacy policy");
  // Version and the release's own date sit at the top (04 §11).
  expect(screen.getByText("approved-v2").parentElement).toHaveTextContent(
    "Version: approved-v2",
  );
  expect(screen.getByText("28 Sep")).toHaveAttribute(
    "datetime",
    "2026-09-28T00:00:00Z",
  );
  expect(
    screen.getByRole("link", { name: "Read the current version" }),
  ).toHaveAttribute("href", "/policies/privacy");
  expect(screen.getByRole("link", { name: "Account terms" })).toHaveAttribute(
    "href",
    "/terms?version=approved-v1",
  );
  const print = vi.spyOn(window, "print").mockImplementation(() => {});
  fireEvent.click(screen.getByRole("button", { name: "Print this policy" }));
  expect(print).toHaveBeenCalledOnce();
  print.mockRestore();
  await expect(
    policyLoader({
      request: new Request("https://example.test/policies/missing"),
      params: { kind: "missing" },
    }),
  ).rejects.toMatchObject({ status: 404 });
  await expect(
    policyLoader({
      request: new Request("https://example.test/policies/refunds"),
      params: { kind: "refunds" },
    }),
  ).rejects.toMatchObject({ status: 404 });
});
const home = {
  kind: "home",
  version: 1,
  release_id: "home",
  label: "home-v1",
  data: defaultHome,
  updated_at: "2026-09-28T00:00:00Z",
};
it("explains buying with the home page's steps, the services and the questions", async () => {
  reply({ ...home, release_id: "" });
  const data = await infoLoader({
    request: new Request("https://playora.example/how-it-works"),
  });
  // The catalog reply is not a listing, so the page shows without its games.
  expect(data).toMatchObject({ defaultContent: true, catalog: null });
  const view = render(<Information loaderData={data} />, {
    wrapper: MemoryRouter,
  });
  expect(
    screen.getByRole("heading", { name: "How PLAYORA works" }),
  ).toBeVisible();
  expect(
    [...view.container.querySelectorAll(".home-steps h3")].map(
      (h) => h.textContent,
    ),
  ).toEqual(["Choose", "Details", "Review", "Pay"]);
  // Nobody is in a purchase here, so no step is the current one (#606).
  expect(view.container.querySelector("[aria-current='step']")).toBeNull();
  expect(
    [...view.container.querySelectorAll(".how-services h3")].map(
      (h) => h.textContent,
    ),
  ).toEqual(["Boosting", "Shop", "Accounts", "News"]);
  expect(view.container.querySelector(".how-services img")).toBeNull();
  // The first question is open; refunds and selling keep today's words.
  expect(screen.getByRole("button", { name: "How do I pay?" })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
  fireEvent.click(screen.getByRole("button", { name: "How do refunds work?" }));
  expect(screen.getByText(/use Help on the order/)).toBeVisible();
  fireEvent.click(
    screen.getByRole("button", { name: "How do I sell my account?" }),
  );
  expect(screen.getByText(/starts with a private review/)).toBeVisible();
  expect(screen.getByRole("link", { name: "Contact PLAYORA" })).toHaveAttribute(
    "href",
    "/contact",
  );
});
it("shows published service introductions and questions in place of ours", async () => {
  const introductions = ["boost", "accounts", "shop", "payment", "news"].map(
    (kind) => ({
      kind,
      title: `Published ${kind}`,
      description: `Published ${kind} text`,
    }),
  );
  reply({
    ...home,
    data: {
      ...defaultHome,
      introductions,
      faqs: [{ question: "Published question?", answer: "Published answer." }],
    },
  });
  render(
    <Information
      loaderData={await infoLoader({
        request: new Request("https://playora.example/how-it-works"),
      })}
    />,
    {
      wrapper: MemoryRouter,
    },
  );
  expect(screen.getByText("Published boost text")).toBeVisible();
  // The board draws four services; "payment" is not one of them.
  expect(screen.queryByText("Published payment text")).toBeNull();
  expect(screen.getByText("Published answer.")).toBeVisible();
  expect(screen.queryByRole("button", { name: "How do I pay?" })).toBeNull();
});
it("labels requested agreement versions without inventing effective dates", () => {
  render(
    <PolicyDocument
      data={{
        text: "Versioned terms",
        version: "v1",
        preview: false,
        sections: [],
      }}
      requestedVersion="v1"
    />,
    { wrapper: MemoryRouter },
  );
  expect(
    screen.getByRole("link", { name: "Read the current version" }),
  ).toHaveAttribute("href", "/terms");
});
