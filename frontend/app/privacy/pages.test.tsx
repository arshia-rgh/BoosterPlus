import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, onTestFinished, vi } from "vitest";
import { useResource } from "../orders/resource";
import { post } from "../identity/api";
import Privacy from "./pages";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
let state = "reviewed",
  version = 1,
  enabled = true;
const policy = {
  enabled,
  financial_days: 1,
  dispute_days: 1,
  audit_days: 1,
  support_days: 1,
  grace_days: 1,
  policy_text: "Reviewed owner policy",
  backup_policy: "Operator policy",
  preserve_evidence: true,
};
beforeEach(() => {
  state = "reviewed";
  version = 1;
  enabled = true;
  vi.mocked(post).mockReset();
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("retention")
      ? { release_id: "policy", label: "v1", data: { ...policy, enabled } }
      : {
          requests: [
            {
              id: "request",
              version,
              state,
              user_id: "customer",
              manual_hold: false,
              hold_reason: "",
              eligible_at: null,
              created_at: "2026-12-01T10:00:00Z",
            },
          ],
          next: "",
        },
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
});
const view = (admin = false) => (
  <MemoryRouter>
    <Privacy admin={admin} />
  </MemoryRouter>
);
const label = "I reviewed this action, current policy and retained records.";
it("requires fresh confirmation for each owner action and observed request version", () => {
  const page = render(view(true));
  fireEvent.click(screen.getByLabelText(label));
  expect(screen.getByLabelText(label)).toBeChecked();
  const submit = document.querySelector('button[type="submit"]');
  fireEvent.click(screen.getByRole("button", { name: "Erase eligible data" }));
  // The red button replaces the green one instead of fading into it.
  expect(submit).not.toBeInTheDocument();
  expect(screen.getByLabelText(label)).not.toBeChecked();
  expect(screen.getByText(/Erasure revokes sign-in/)).toBeVisible();
  expect(
    screen.getByRole("button", {
      name: "Erase eligible profile and private data",
    }),
  ).toHaveAttribute("data-variant", "destructive");
  fireEvent.click(screen.getByLabelText(label));
  version = 2;
  page.rerender(view(true));
  expect(screen.getByLabelText(label)).not.toBeChecked();
  expect(
    screen.getByRole("button", {
      name: "Recheck holds and retention",
      pressed: true,
    }),
  ).toBeInTheDocument();
});
it("offers only the actions the request's state allows", () => {
  enabled = false;
  render(view(true));
  const group = screen.getByRole("group", { name: "Action" });
  expect(
    Array.from(
      group.querySelectorAll("button"),
      (button) => button.textContent,
    ),
  ).toEqual(["Recheck holds and retention", "Place owner hold"]);
});
it("falls back to the recheck when a picked action is no longer offered", () => {
  const page = render(view(true));
  fireEvent.click(screen.getByRole("button", { name: "Erase eligible data" }));
  enabled = false;
  page.rerender(view(true));
  expect(
    screen.queryByRole("button", {
      name: "Erase eligible profile and private data",
    }),
  ).toBeNull();
  expect(
    screen.getByRole("button", {
      name: "Recheck holds and retention",
      pressed: true,
    }),
  ).toBeInTheDocument();
});
it("sends the owner's action with the observed version and policy, then shows the result", async () => {
  vi.mocked(post).mockResolvedValueOnce({ state: "reviewed" });
  render(view(true));
  expect(screen.getByRole("group", { name: "Action" })).toBeInTheDocument();
  fireEvent.click(screen.getByLabelText(label));
  const submit = screen
    .getAllByRole("button", { name: "Recheck holds and retention" })
    .find((button) => button.getAttribute("type") === "submit");
  if (!submit) throw new Error("Missing submit");
  fireEvent.click(submit);
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/admin/privacy/requests/request",
      { version: 1, action: "review", reason: "", policy_id: "policy" },
      expect.anything(),
    );
  });
  expect(
    await screen.findByText(
      "Selected action: Recheck holds and retention. Status: Reviewed",
    ),
  ).toBeVisible();
});
it("does not offer customer cancellation after live erasure starts", () => {
  state = "erased_pending_files";
  render(view());
  expect(
    screen.queryByRole("button", { name: "Cancel deletion request" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText(/This request can no longer be cancelled/),
  ).toBeVisible();
  expect(
    screen.getByText(/Exports contain personal information/),
  ).toBeVisible();
});
it("cancels a customer's own request only after its confirmation", async () => {
  // jsdom has no modal dialog; open and close it by attribute.
  for (const [name, run] of [
    [
      "showModal",
      (dialog: HTMLDialogElement) => {
        dialog.setAttribute("open", "");
      },
    ],
    [
      "close",
      (dialog: HTMLDialogElement) => {
        dialog.removeAttribute("open");
      },
    ],
  ] as const)
    Object.defineProperty(HTMLDialogElement.prototype, name, {
      configurable: true,
      value(this: HTMLDialogElement) {
        run(this);
      },
    });
  onTestFinished(() => {
    Reflect.deleteProperty(HTMLDialogElement.prototype, "showModal");
    Reflect.deleteProperty(HTMLDialogElement.prototype, "close");
  });
  vi.mocked(post).mockResolvedValueOnce({ state: "cancelled" });
  render(view());
  fireEvent.click(
    screen.getByRole("button", { name: "Cancel deletion request" }),
  );
  const dialog = screen.getByRole("dialog");
  const confirm = Array.from(dialog.querySelectorAll("button")).find(
    (button) => button.getAttribute("type") === "submit",
  );
  if (!confirm) throw new Error("Missing confirm");
  fireEvent.click(confirm);
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByLabelText("Cancel my pending request before erasure begins"),
  );
  fireEvent.click(confirm);
  await waitFor(() => {
    expect(post).toHaveBeenCalledWith(
      "/privacy/requests/request",
      { version: 1, action: "cancel", reason: "", policy_id: "policy" },
      expect.anything(),
    );
  });
});
it("keeps customer deletion disabled while the policy does not enable it", () => {
  enabled = false;
  render(view());
  expect(
    screen.getByText("Account deletion requests are currently unavailable."),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Request account deletion" }),
  ).toBeDisabled();
});

it.each(SUPPORTED_LOCALES)(
  "preserves the selected privacy action and confirmation while switching to %s",
  async (locale) => {
    const resources = await loadResources(locale, ["privacy", "ui", "common"]);
    const page = render(
      <I18nProvider locale="en" resources={resources}>
        <MemoryRouter>
          <Privacy admin />
        </MemoryRouter>
      </I18nProvider>,
    );
    const erase = screen.getByRole("button", { name: "Erase eligible data" });
    fireEvent.click(erase);
    const checkbox = screen.getByRole("checkbox");
    fireEvent.click(checkbox);
    page.rerender(
      <I18nProvider locale={locale} resources={resources}>
        <MemoryRouter>
          <Privacy admin />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(erase).toHaveAttribute("aria-pressed", "true");
    expect(checkbox).toBeChecked();
    expect(screen.getByText(/Operator policy/)).toBeInTheDocument();
    expect(screen.getByText("Reviewed owner policy")).toBeVisible();
    const labels = {
      en: "Privacy request review",
      ar: "مراجعة طلب الخصوصية",
      fr: "Examen des demandes de confidentialité",
      id: "Peninjauan permintaan privasi",
      ja: "プライバシー申請の審査",
      "zh-Hans": "隐私请求审核",
      ru: "Рассмотрение запросов о конфиденциальности",
    };
    expect(
      screen
        .getAllByRole("heading", {
          level: 2,
          name:
            new Map(Object.entries(labels)).get(locale) ??
            "Missing locale heading",
        })
        .at(0),
    ).toBeInTheDocument();
  },
);
it("keeps the retention disclosure in place and shows the published policy when its read finishes", () => {
  let waiting = true;
  vi.mocked(useResource).mockImplementation((path) =>
    path === "/site/retention"
      ? {
          data: waiting
            ? null
            : { release_id: "policy", label: "v1", data: policy },
          loading: waiting,
          error: null,
          reload: vi.fn(),
        }
      : {
          data: { requests: [], next: "" },
          loading: false,
          error: null,
          reload: vi.fn(),
        },
  );
  const { rerender } = render(view());
  const trigger = screen.getByRole("button", { name: "Retention policy" });
  // Said beside the deletion form and in the policy, announced only once.
  const loading = "Loading retention policy…";
  expect(
    screen.getByText(loading, { selector: ".privacy-slot > p" }),
  ).toBeVisible();
  fireEvent.click(trigger);
  expect(screen.getAllByText(loading)).toHaveLength(2);
  expect(
    screen.getAllByRole("status").filter((el) => el.textContent === loading),
  ).toHaveLength(1);
  // Deletion waits for the policy, without claiming it is unavailable: the
  // note only keeps its place (privacy.css hides it), so nothing moves.
  const unavailable = "Account deletion requests are currently unavailable.";
  expect(
    screen.getByRole("button", { name: "Request account deletion" }),
  ).toBeDisabled();
  expect(
    screen.getByText(unavailable).closest('[data-waiting="true"]'),
  ).not.toBeNull();
  waiting = false;
  rerender(view());
  expect(screen.getByRole("button", { name: "Retention policy" })).toBe(
    trigger,
  );
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  // Server text is bidi-isolated inside the translated sentence (card #564).
  expect(screen.getByText("Retention policy · \u2068v1\u2069")).toBeVisible();
  expect(screen.getByText("Reviewed owner policy")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Read our privacy policy" }),
  ).toHaveAttribute("href", "/policies/privacy");
  expect(
    screen.getByText("Backup policy: \u2068Operator policy\u2069"),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Request account deletion" }),
  ).toBeEnabled();
  expect(screen.queryByText(unavailable)).toBeNull();
  expect(screen.queryByText(loading)).toBeNull();
  expect(screen.getByText("No privacy requests.")).toBeVisible();
});
it("shortens request ids, keeps the full id findable, marks a hold as a caution and shows a failed policy read as a region error (card #564)", () => {
  const id = "5eed91e7-2506-41cc-84b4-3db22d6d2118";
  const retry = vi.fn();
  vi.mocked(useResource).mockImplementation((path) =>
    path === "/site/retention"
      ? { data: null, loading: false, error: new Error("down"), reload: retry }
      : {
          data: {
            requests: [
              {
                id,
                version: 1,
                state: "held",
                user_id: "c0ffee00-0000-4000-8000-000000000001",
                manual_hold: false,
                hold_reason: "",
                eligible_at: null,
                created_at: "2026-12-01T10:00:00Z",
              },
            ],
            next: "",
          },
          loading: false,
          error: null,
          reload: vi.fn(),
        },
  );
  const admin = render(view(true));
  const item = screen.getByTitle(id);
  expect(item).toHaveAttribute("title", id);
  expect(item).toHaveTextContent("Request 5eed91e7");
  expect(item).not.toHaveTextContent(id);
  expect(item.querySelector(".list-pill")).toHaveAttribute(
    "data-tone",
    "action",
  );
  // The review panel keeps the full id.
  expect(screen.getByText(id)).toBeVisible();
  // R-088: phones hide the action form with its hint, and say why.
  expect(
    screen.getByText("Editing needs a larger screen."),
  ).toBeInTheDocument();
  expect(
    screen
      .getByText("Actions require a recent authenticator or email check.")
      .closest("[data-edit-entry]"),
  ).not.toBeNull();
  expect(
    screen.getByText("We couldn’t load the retention policy."),
  ).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalled();
  admin.unmount();
  render(view());
  const short = screen.getByText("5eed91e7");
  expect(short).toHaveAttribute("title", id);
  expect(short).toHaveAttribute("dir", "ltr");
});
