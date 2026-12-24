import { expect, it } from "vitest";
import { publicationBlocker } from "./selling-progress";

it("names the seller payment that holds back publication", () => {
  expect(
    publicationBlocker("seller_payment", true, "recipient_pending"),
  ).toMatchObject({ label: "Review historical seller obligation" });
});
