import { fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryRouter, RouterProvider } from "react-router";
import { expect, it, vi } from "vitest";
import { ListingReadiness, publicationTodo } from "./admin-readiness";
import type { ReadinessResource } from "./selling-progress";

const clean = { blockers: [], issues: [], dirty: false, preview: true };
const issue = (path: string) => ({ path, message: "Fix this." });

it("joins the server's answer with what is on screen, in the checklist's order", () => {
  expect(publicationTodo(clean)).toEqual([]);
  // "publication" and "listing" only say that it is not published yet.
  expect(
    publicationTodo({ ...clean, blockers: ["listing", "publication"] }),
  ).toEqual([]);
  expect(
    publicationTodo({
      ...clean,
      blockers: ["seller_payment", "listing_terms"],
      issues: [
        issue("product.thumbnail_id"),
        issue("product.title"),
        issue("product.commission.base_minor"),
        issue("product.dispute_hours"),
      ],
      preview: false,
    }),
  ).toEqual([
    "listing_details",
    "listing_price",
    "listing_images",
    "listing_terms",
    "seller_payment",
    "preview",
  ]);
  // A preview of unsaved text is not the saved listing.
  expect(publicationTodo({ ...clean, dirty: true })).toEqual([
    "save",
    "preview",
  ]);
});

const data = { blockers: ["listing_terms"], listing_id: "listing" };
function show(
  resource: Partial<ReadinessResource>,
  props: Partial<Parameters<typeof ListingReadiness>[0]> = {},
) {
  render(
    <RouterProvider
      router={createMemoryRouter([
        {
          path: "*",
          element: (
            <ListingReadiness
              resource={{
                data,
                error: null,
                loading: false,
                reload: vi.fn(),
                ...resource,
              }}
              submissionID="submission"
              todo={["listing_terms", "preview"]}
              asked={false}
              showPreview={vi.fn()}
              {...props}
            />
          ),
        },
      ])}
    />,
  );
}

it("lists what is done and links what is left to do", () => {
  const showPreview = vi.fn();
  show({}, { showPreview });
  const items = screen.getAllByRole("listitem").map((item) => item.textContent);
  expect(items).toEqual([
    "Complete listing detailsDone",
    "Check the listing price and commissionsDone",
    "Add a card picture and listing mediaDone",
    "Complete buyer terms and delivery timingTo do",
    "Preview the saved listingTo do",
  ]);
  expect(
    screen.getByRole("link", {
      name: "Complete buyer terms and delivery timing",
    }),
  ).toHaveAttribute("href", "/?section=terms");
  expect(screen.queryByRole("alert")).toBeNull();
  fireEvent.click(
    screen.getByRole("button", { name: "Preview the saved listing" }),
  );
  expect(showPreview).toHaveBeenCalledOnce();
});

it("says what to finish once publishing was asked for", () => {
  show({}, { asked: true });
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Finish the items marked To do.",
  );
});

it("says nothing is done while the server has not answered", () => {
  const reload = vi.fn();
  show({ data: null, error: new Error("down"), reload });
  expect(screen.queryByRole("list")).toBeNull();
  fireEvent.click(
    within(screen.getByRole("alert")).getByRole("button", {
      name: "Retry publication status",
    }),
  );
  expect(reload).toHaveBeenCalledOnce();
});
