import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { cleanup, render } from "@testing-library/react";
import { expect, it } from "vitest";
import PolicyText from "../site/policy-text";
import { promiseLinks } from "./page";

// The published terms (`playora-terms-2026-11-03-wallet`, the label live
// serves). A new terms version must keep these clauses where the home's
// promise links point.
const policy = JSON.parse(
  // Tests run from frontend/.
  readFileSync(resolve("../docs/legal/2026-11-03-wallet/POLICY.json"), "utf8"),
) as { data: { text: string; sections: { kind: string; text: string }[] } };

/** The heading a policy page renders at the link's anchor, rendered as
 * `/policies/<kind>` renders it (site/policy-document.tsx). */
function clause(href: string) {
  const match = /^\/policies\/([a-z_]+)#(.+)$/.exec(href);
  if (!match) throw new Error(`Not a clause link: ${href}`);
  const [, kind, id] = match;
  const text = policy.data.sections.find(
    (section) => section.kind === kind,
  )?.text;
  if (!kind || !text || !id) throw new Error(`No section for ${href}`);
  const { container } = render(
    <PolicyText text={text} prefix={`policy-${kind}-clause`} />,
  );
  const heading = container.querySelector(`[id="${id}"]`)?.textContent;
  cleanup();
  return heading;
}

it("links each home promise to its clause in the published terms (card #384)", () => {
  expect(clause(promiseLinks.refund)).toBe("1. Our full refund promise");
  expect(clause(promiseLinks.damage)).toBe("4. Damage caused by our team");
  expect(clause(promiseLinks.disputes)).toBe("3. Ask for another review");
});

it("words each promise as the clause does", () => {
  const all = [
    policy.data.text,
    ...policy.data.sections.map((section) => section.text),
  ].join("\n");
  expect(all).toContain(
    "If PLAYORA fails an agreed deliverable or condition of your accepted order, you are entitled to 100% of the affected order's purchase payment back.",
  );
  expect(all).toContain("Partial work does not reduce a full refund owed");
  expect(all).toContain(
    "we provide fair monetary compensation for verified harm, separately from any full order refund owed",
  );
  expect(all).toContain(
    "The interface also normally allows disputes for 365 days after boost/shop completion",
  );
  expect(all).toContain("request a second review");
});
