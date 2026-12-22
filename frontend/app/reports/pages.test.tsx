import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { post, APIError } from "../identity/api";
import Reports from "./pages";
import { downloadReport, type Report } from "./model";
vi.mock("../identity/api", async (original) => ({
  ...(await original<typeof import("../identity/api")>()),
  post: vi.fn(),
}));
vi.mock("./model", async (original) => ({
  ...(await original<typeof import("./model")>()),
  downloadReport: vi.fn(),
}));
afterEach(() => {
  vi.clearAllMocks();
});
const report: Report = {
  kind: "orders",
  basis: "Current operational metadata",
  observed_at: "2026-09-10T00:00:00Z",
  query: {
    kind: "orders",
    from: "2026-09-01T00:00:00Z",
    to: "2026-10-01T00:00:00Z",
    state: "",
    search: "",
    after: "",
  },
  columns: [{ key: "id", label: "Order ID" }],
  rows: [["order-id"]],
  next: "next-page",
  count: 1,
  digest: "a".repeat(64),
};
async function preview() {
  vi.mocked(post).mockResolvedValueOnce(report);
  render(<Reports />);
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: "2026-09-01" },
  });
  fireEvent.change(screen.getByLabelText("Until"), {
    target: { value: "2026-10-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await screen.findByText("order-id");
}
it("downloads the exact reviewed page only after an explicit audit reason", async () => {
  await preview();
  const button = screen.getByRole("button", {
    name: "Download this page (.json)",
  });
  expect(button).toBeEnabled();
  fireEvent.click(button);
  expect(screen.getByText("Use 1–2,000 characters.")).toBeVisible();
  fireEvent.change(screen.getByLabelText("Reason for export"), {
    target: { value: "Review operations" },
  });
  vi.mocked(post).mockResolvedValueOnce({ report, audit_id: "audit" });
  fireEvent.click(button);
  await waitFor(() => {
    expect(downloadReport).toHaveBeenCalledWith({ report, audit_id: "audit" });
  });
  expect(post).toHaveBeenLastCalledWith(
    "/admin/reports/export",
    { query: report.query, digest: report.digest, reason: "Review operations" },
    expect.anything(),
  );
  expect(
    (
      await screen.findByText("Report page downloaded. Audit reference: audit")
    ).closest('[role="status"]'),
  ).not.toBeNull();
});
it("shows the board's prompt, preparing, empty and first-page states (canvas AdmReports)", async () => {
  let answer: (value: Report) => void = () => undefined;
  vi.mocked(post).mockReturnValueOnce(
    new Promise<Report>((resolve) => {
      answer = resolve;
    }),
  );
  render(<Reports />);
  expect(
    screen.getByText(
      "Choose a report and its filters, then Apply to preview up to 100 records.",
    ),
  ).toBeVisible();
  expect(
    screen.getByText("Audit reports are restricted to the owner."),
  ).toBeVisible();
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: "2026-09-01" },
  });
  fireEvent.change(screen.getByLabelText("Until"), {
    target: { value: "2026-10-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Preparing report…",
  );
  answer({ ...report, rows: [], count: 0, next: "" });
  expect(
    await screen.findByText("No records match these filters."),
  ).toBeVisible();
  // An empty page can still be exported with an audit reason, as on main
  // (engineer review round 3).
  expect(
    screen.getByRole("button", { name: "Download this page (.json)" }),
  ).toBeVisible();
  expect(screen.getByText(/UTC\. Text is preserved exactly/)).toBeVisible();
});
it("disables the first-page button on the first report page", async () => {
  await preview();
  expect(
    screen.getByRole("button", { name: "First report page" }),
  ).toBeDisabled();
  expect(
    screen.getByRole("button", { name: "Next report page" }),
  ).toBeEnabled();
});
it("previews orders in the board's columns with readable values (card #573)", async () => {
  vi.mocked(post).mockResolvedValueOnce({
    ...report,
    columns: [
      { key: "id", label: "Order ID" },
      { key: "created_at", label: "Created (UTC)" },
      { key: "version", label: "Version" },
      { key: "state", label: "Current state" },
      { key: "game", label: "Game at purchase" },
      { key: "slug", label: "Game slug" },
    ],
    rows: [
      [
        "order-id",
        "2026-09-02T10:30:00Z",
        "3",
        "in_progress",
        "Mobile Legends",
        "mlbb",
      ],
    ],
  });
  render(<Reports />);
  fireEvent.change(screen.getByLabelText("From"), {
    target: { value: "2026-09-01" },
  });
  fireEvent.change(screen.getByLabelText("Until"), {
    target: { value: "2026-10-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await screen.findByText("order-id");
  // Board order: ID, game, state, created; version and slug stay in the download.
  expect(
    screen.getAllByRole("columnheader").map((cell) => cell.textContent),
  ).toEqual(["Order ID", "Game at purchase", "Current state", "Created (UTC)"]);
  expect(
    within(screen.getByRole("table")).getByText("In progress"),
  ).toBeVisible();
  expect(screen.queryByText("2026-09-02T10:30:00Z")).toBeNull();
  expect(screen.queryByText("mlbb")).toBeNull();
});
it("invalidates a preview when filters change", async () => {
  await preview();
  fireEvent.change(screen.getByLabelText("Report"), {
    target: { value: "staff" },
  });
  expect(
    screen.queryByRole("button", { name: "Download this page (.json)" }),
  ).not.toBeInTheDocument();
  expect(screen.getByLabelText("Status")).toHaveValue("");
});
it("rejects stale previews visibly and never downloads a guessed replacement", async () => {
  await preview();
  fireEvent.change(screen.getByLabelText("Reason for export"), {
    target: { value: "Review" },
  });
  vi.mocked(post).mockRejectedValueOnce(
    new APIError("Records changed. Refresh preview."),
  );
  fireEvent.click(
    screen.getByRole("button", { name: "Download this page (.json)" }),
  );
  await screen.findByRole("alert");
  expect(downloadReport).not.toHaveBeenCalled();
  expect(screen.queryByText("order-id")).not.toBeInTheDocument();
});
it("preserves the exact filters in the bounded next-page request", async () => {
  await preview();
  vi.mocked(post).mockResolvedValueOnce({
    ...report,
    next: "",
    query: { ...report.query, after: report.next },
  });
  fireEvent.click(screen.getByRole("button", { name: "Next report page" }));
  await screen.findByRole("button", { name: "First report page" });
  expect(post).toHaveBeenLastCalledWith(
    "/admin/reports/preview",
    { ...report.query, after: report.next },
    expect.anything(),
  );
});

it("keeps First report page when a later page comes back empty (card #573)", async () => {
  await preview();
  vi.mocked(post).mockResolvedValueOnce({
    ...report,
    rows: [],
    count: 0,
    next: "",
    query: { ...report.query, after: report.next },
  });
  fireEvent.click(screen.getByRole("button", { name: "Next report page" }));
  await screen.findByText("No records match these filters.");
  expect(
    screen.getByRole("button", { name: "First report page" }),
  ).toBeEnabled();
});

it.each(SUPPORTED_LOCALES)(
  "preserves reviewed export payload and authored reason across a switch to %s",
  async (locale) => {
    const resources = await loadResources(locale, ["reports", "ui", "common"]);
    vi.mocked(post).mockResolvedValueOnce(report);
    const view = render(
      <I18nProvider locale="en" resources={resources}>
        <Reports />
      </I18nProvider>,
    );
    fireEvent.change(screen.getByLabelText("From"), {
      target: { value: "2026-09-01" },
    });
    fireEvent.change(screen.getByLabelText("Until"), {
      target: { value: "2026-10-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByText("order-id");
    const reason = screen.getByLabelText("Reason for export");
    fireEvent.change(reason, {
      target: { value: "Authored justification – سبب" },
    });
    view.rerender(
      <I18nProvider locale={locale} resources={resources}>
        <Reports />
      </I18nProvider>,
    );
    expect(reason).toHaveValue("Authored justification – سبب");
    expect(screen.getByText("order-id")).toBeInTheDocument();
    expect(post).toHaveBeenCalledTimes(1);
    if (locale !== "en")
      expect(
        screen.queryByRole("button", { name: "Apply" }),
      ).not.toBeInTheDocument();
    vi.mocked(post).mockResolvedValueOnce({ report, audit_id: "audit" });
    const button = Array.from(view.container.querySelectorAll("button")).find(
      (button) => button.textContent.includes(".json"),
    );
    if (!button) throw new Error("Missing download button");
    fireEvent.click(button);
    await waitFor(() => {
      expect(downloadReport).toHaveBeenCalledWith({
        report,
        audit_id: "audit",
      });
    });
    expect(post).toHaveBeenLastCalledWith(
      "/admin/reports/export",
      {
        query: report.query,
        digest: report.digest,
        reason: "Authored justification – سبب",
      },
      expect.anything(),
    );
  },
);

it("retranslates existing date errors without changing the report draft", async () => {
  const [fr, ja] = await Promise.all(
    (["fr", "ja"] as const).map((locale) =>
      loadResources(locale, ["reports", "ui"]),
    ),
  );
  const resources = { ...fr, ...ja };
  const french = createTranslator("fr", resources, "reports");
  const japanese = createTranslator("ja", resources, "reports");
  const view = render(
    <I18nProvider locale="fr" resources={resources}>
      <Reports />
    </I18nProvider>,
  );
  const start = screen.getByLabelText(french("pages.from"));
  const end = screen.getByLabelText(french("pages.until"));
  fireEvent.change(start, { target: { value: "2026-10-02" } });
  fireEvent.change(end, { target: { value: "2026-10-01" } });
  fireEvent.click(screen.getByRole("button", { name: french("pages.apply") }));
  expect(
    await screen.findAllByText(french("copy.chooseAnEndDateAfterTheStart")),
  ).not.toHaveLength(0);
  view.rerender(
    <I18nProvider locale="ja" resources={resources}>
      <Reports />
    </I18nProvider>,
  );
  expect(
    screen.getAllByText(japanese("copy.chooseAnEndDateAfterTheStart")),
  ).not.toHaveLength(0);
  expect(
    screen.queryByText(french("copy.chooseAnEndDateAfterTheStart")),
  ).toBeNull();
  expect(start).toHaveValue("2026-10-02");
  expect(end).toHaveValue("2026-10-01");
  expect(post).not.toHaveBeenCalled();
});

// Card #681: while busy only the fields lock; Apply and Download keep focus
// and ignore presses, and Enter in a field moves focus to the busy Apply.
it("keeps focus on the busy Apply after Enter in a field (#681)", async () => {
  let answer: (value: Report) => void = () => undefined;
  vi.mocked(post).mockReturnValueOnce(
    new Promise<Report>((resolve) => {
      answer = resolve;
    }),
  );
  render(<Reports />);
  const from = screen.getByLabelText("From");
  fireEvent.change(from, { target: { value: "2026-09-01" } });
  fireEvent.change(screen.getByLabelText("Until"), {
    target: { value: "2026-10-01" },
  });
  const apply = screen.getByRole("button", { name: "Apply" });
  const search = screen.getByLabelText("Search");
  search.focus();
  const form = apply.closest("form");
  if (!form) throw new Error("Expected the report form");
  fireEvent.submit(form);
  await screen.findByText("Preparing report…");
  expect(apply).toHaveFocus();
  expect(apply).toBeEnabled();
  expect(apply).toHaveAttribute("aria-disabled", "true");
  expect(apply).toHaveAttribute("aria-busy", "true");
  expect(from).toBeDisabled();
  expect(search).toBeDisabled();
  fireEvent.click(apply);
  fireEvent.submit(form);
  expect(post).toHaveBeenCalledOnce();
  answer(report);
  await screen.findByText("order-id");
  expect(apply).not.toHaveAttribute("aria-disabled");
  expect(from).toBeEnabled();
});
it("keeps focus on the busy Download and ignores a second press (#681)", async () => {
  await preview();
  fireEvent.change(screen.getByLabelText("Reason for export"), {
    target: { value: "Review operations" },
  });
  let finish: (value: unknown) => void = () => undefined;
  vi.mocked(post).mockReturnValueOnce(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const button = screen.getByRole("button", {
    name: "Download this page (.json)",
  });
  button.focus();
  fireEvent.click(button);
  const busy = await screen.findByRole("button", { name: "Preparing…" });
  expect(busy).toBe(button);
  expect(busy).toHaveFocus();
  expect(busy).toBeEnabled();
  expect(busy).toHaveAttribute("aria-disabled", "true");
  fireEvent.click(busy);
  expect(post).toHaveBeenCalledTimes(2);
  finish({ report, audit_id: "audit" });
  await screen.findByText("Report page downloaded. Audit reference: audit");
});

// Card #753: the pager goes away while the next page loads, so focus follows
// the work: the loading line, then the new page's heading or the error.
it.each(["next page", "error"])(
  "keeps focus on the report when the pager loads the %s (#753)",
  async (result) => {
    await preview();
    let finish: () => void = () => undefined;
    vi.mocked(post).mockReturnValueOnce(
      new Promise<Report>((resolve, reject) => {
        finish = () => {
          if (result === "error") reject(new APIError("Reports are down."));
          else
            resolve({
              ...report,
              next: "",
              query: { ...report.query, after: report.next },
            });
        };
      }),
    );
    const next = screen.getByRole("button", { name: "Next report page" });
    next.focus();
    fireEvent.click(next);
    expect(await screen.findByRole("status")).toHaveFocus();
    finish();
    if (result === "error") {
      const alert = await screen.findByRole("alert");
      await waitFor(() => {
        expect(alert).toHaveFocus();
      });
    } else {
      const heading = await screen.findByRole("heading", {
        name: /^Preview: 1 record/,
      });
      // Focus moves in an effect, just after the page is drawn (#851).
      await waitFor(() => {
        expect(heading).toHaveFocus();
      });
    }
  },
);
it("moves focus to the result when the download button gives way to it (#753)", async () => {
  await preview();
  fireEvent.change(screen.getByLabelText("Reason for export"), {
    target: { value: "Review operations" },
  });
  vi.mocked(post).mockResolvedValueOnce({ report, audit_id: "audit" });
  const download = screen.getByRole("button", {
    name: "Download this page (.json)",
  });
  download.focus();
  fireEvent.click(download);
  const result = await screen.findByText(
    "Report page downloaded. Audit reference: audit",
  );
  await waitFor(() => {
    expect(result.closest('[role="status"]')).toHaveFocus();
  });
});
