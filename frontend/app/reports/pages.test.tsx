import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { SUPPORTED_LOCALES } from "../i18n/locale";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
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
  fireEvent.change(screen.getByLabelText("From date (UTC, inclusive)"), {
    target: { value: "2026-09-01" },
  });
  fireEvent.change(screen.getByLabelText("Until date (UTC, exclusive)"), {
    target: { value: "2026-10-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Preview report" }));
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
});
it("invalidates a preview when filters change", async () => {
  await preview();
  fireEvent.change(screen.getByLabelText("Report"), {
    target: { value: "staff" },
  });
  expect(
    screen.queryByRole("button", { name: "Download this page (.json)" }),
  ).not.toBeInTheDocument();
  expect(screen.getByLabelText("Current status")).toHaveValue("");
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
    fireEvent.change(screen.getByLabelText("From date (UTC, inclusive)"), {
      target: { value: "2026-09-01" },
    });
    fireEvent.change(screen.getByLabelText("Until date (UTC, exclusive)"), {
      target: { value: "2026-10-01" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Preview report" }));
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
        screen.queryByRole("button", { name: "Preview report" }),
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
  const start = screen.getByLabelText(french("pages.fromDateUTCInclusive"));
  const end = screen.getByLabelText(french("pages.untilDateUTCExclusive"));
  fireEvent.change(start, { target: { value: "2026-10-02" } });
  fireEvent.change(end, { target: { value: "2026-10-01" } });
  fireEvent.click(
    screen.getByRole("button", { name: french("pages.previewReport") }),
  );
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
