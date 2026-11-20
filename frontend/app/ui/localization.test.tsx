import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { I18nProvider } from "../i18n/provider";
import { createTranslator, loadResources } from "../i18n/runtime";
import { Loading } from "./loading";
import ErrorPage from "./error-page";
import { DataTable } from "./data-table";
import { DiscountedPrice } from "./price";
import { formatDate } from "./format";
import { nativeFieldIssues } from "./form-validation";

describe("shared interface localization", () => {
  it("renders Arabic loading and recoverable error guidance", async () => {
    const resources = await loadResources("ar", ["ui"]);
    render(
      <MemoryRouter>
        <I18nProvider locale="ar" resources={resources}>
          <Loading />
          <ErrorPage error={new Error("private error detail")} />
        </I18nProvider>
      </MemoryRouter>,
    );
    expect(screen.getByText("جارٍ تحميل صفحتك…")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "تعذّر فتح هذه الصفحة" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "حاول مرة أخرى" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("private error detail")).not.toBeInTheDocument();
  });
  it("uses Arabic plural categories for selected table rows", async () => {
    const resources = await loadResources("ar", ["ui"]);
    render(
      <MemoryRouter>
        <I18nProvider locale="ar" resources={resources}>
          <DataTable
            id="localized-rows"
            label="طلبات"
            columns={[
              {
                key: "name",
                header: "الاسم",
                cell: (row: { id: string }) => row.id,
              },
            ]}
            rows={[{ id: "A" }, { id: "B" }]}
            rowKey={(row) => row.id}
            rowName={(row) => row.id}
            rowLink={(row) => ({ to: `/orders/${row.id}`, label: row.id })}
            bulkActions={[{ label: "أرشفة", run: () => undefined }]}
            empty={{ title: "لا توجد طلبات", description: "لا توجد نتائج" }}
          />
        </I18nProvider>
      </MemoryRouter>,
    );
    fireEvent.click(
      screen.getByRole("checkbox", { name: "تحديد كل صفوف هذه الصفحة" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("تم تحديد صفّين");
  });
  it("localizes authoritative money and saving copy without changing its amount or currency", async () => {
    const resources = await loadResources("fr", ["ui"]);
    render(
      <I18nProvider locale="fr" resources={resources}>
        <DiscountedPrice
          price={{
            currency: "USD",
            amount_minor: "12345",
            original_minor: "15000",
            discount: {
              percent_off: 17,
              amount_off_minor: "2655",
              token: "price-token",
            },
          }}
          showSaving
        />
      </I18nProvider>,
    );
    expect(screen.getByText(/Vous économisez/)).toHaveTextContent("26,55");
    expect(screen.getByText(/Vous économisez/)).toHaveTextContent("USD");
    expect(screen.getByText(/123,45/)).toBeInTheDocument();
  });
  it("accepts an explicit translator for native form messages and locale for deterministic dates", async () => {
    const resources = await loadResources("fr", ["ui"]);
    const t = createTranslator("fr", resources, "ui");
    const form = document.createElement("form");
    const input = document.createElement("input");
    input.name = "email";
    input.required = true;
    form.append(input);
    expect(nativeFieldIssues(form, t)).toEqual([
      { path: "email", message: "Remplissez ce champ." },
    ]);
    expect(formatDate("2026-01-02T12:00:00Z", { locale: "fr" })).toBe(
      "2 janv. 2026",
    );
  });
});
