import { I18nProvider } from "../i18n/provider";
import { loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, expect, it, vi } from "vitest";
import { useResource } from "../orders/resource";
import Privacy from "./pages";
vi.mock("../orders/resource", () => ({ useResource: vi.fn() }));
let state = "reviewed",
  version = 1;
const policy = {
  enabled: true,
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
  vi.mocked(useResource).mockImplementation((path) => ({
    data: path.includes("retention")
      ? { release_id: "policy", label: "v1", data: policy }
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
            },
          ],
          next: "",
        },
    loading: false,
    error: null,
    reload: vi.fn(),
  }));
});
it("requires fresh confirmation for each owner action and observed request version", () => {
  const view = render(
    <MemoryRouter>
      <Privacy admin />
    </MemoryRouter>,
  );
  const label = "I reviewed this action, current policy and retained records.";
  fireEvent.click(screen.getByLabelText(label));
  expect(screen.getByLabelText(label)).toBeChecked();
  fireEvent.change(screen.getByLabelText("Action", { exact: true }), {
    target: { value: "erase" },
  });
  expect(screen.getByLabelText(label)).not.toBeChecked();
  expect(screen.getByText(/Erasure revokes sign-in/)).toBeVisible();
  fireEvent.click(screen.getByLabelText(label));
  version = 2;
  view.rerender(
    <MemoryRouter>
      <Privacy admin />
    </MemoryRouter>,
  );
  expect(screen.getByLabelText(label)).not.toBeChecked();
  expect(screen.getByLabelText("Action", { exact: true })).toHaveValue(
    "review",
  );
});
it("does not offer customer cancellation after live erasure starts", () => {
  state = "erased_pending_files";
  render(
    <MemoryRouter>
      <Privacy />
    </MemoryRouter>,
  );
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

it.each(SUPPORTED_LOCALES)(
  "preserves the selected privacy action and confirmation while switching to %s",
  async (locale) => {
    const resources = await loadResources(locale, ["privacy", "ui", "common"]);
    const view = render(
      <I18nProvider locale="en" resources={resources}>
        <MemoryRouter>
          <Privacy admin />
        </MemoryRouter>
      </I18nProvider>,
    );
    const select = view.container.querySelector<HTMLSelectElement>(
      'select[name="action"]',
    );
    if (!select) throw new Error("Missing action selector");
    fireEvent.change(select, { target: { value: "erase" } });
    const checkbox = screen.getByRole("checkbox");
    fireEvent.click(checkbox);
    view.rerender(
      <I18nProvider locale={locale} resources={resources}>
        <MemoryRouter>
          <Privacy admin />
        </MemoryRouter>
      </I18nProvider>,
    );
    expect(select).toHaveValue("erase");
    expect(checkbox).toBeChecked();
    expect(view.container.querySelector('select[name="action"]')).toBe(select);
    expect(screen.getByText("Reviewed owner policy")).toBeInTheDocument();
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
  const view = () => (
    <MemoryRouter>
      <Privacy />
    </MemoryRouter>
  );
  const { rerender } = render(view());
  const trigger = screen.getByRole("button", { name: "Retention policy" });
  fireEvent.click(trigger);
  expect(screen.getByText("Loading retention policy…")).toBeVisible();
  expect(
    screen.queryByRole("heading", { name: "Request account deletion" }),
  ).toBeNull();
  waiting = false;
  rerender(view());
  expect(screen.getByRole("button", { name: "Retention policy · v1" })).toBe(
    trigger,
  );
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("Reviewed owner policy")).toBeVisible();
  expect(screen.getByText("Backup policy: Operator policy")).toBeVisible();
  expect(
    screen.getByRole("heading", { name: "Request account deletion" }),
  ).toBeVisible();
});
