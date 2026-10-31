import assert from "node:assert/strict";
import test from "node:test";
import { evaluate } from "../scripts/audit.mjs";

const advisory = {
  source: 1244012,
  name: "minimatch",
  url: "https://github.com/advisories/GHSA-g3hv-75wg-m249",
  severity: "moderate",
  range: "<11.0.1",
};
const acceptance = {
  advisories: [{ ...advisory, packages: ["minimatch", "eslint"] }],
};
const clean = { auditReportVersion: 2, vulnerabilities: {} };
const report = (vulnerabilities) => ({
  auditReportVersion: 2,
  vulnerabilities,
});
const accepted = report({
  minimatch: { via: [advisory] },
  eslint: { via: ["minimatch"] },
});

test("accepts exactly the listed development advisory and packages", () => {
  assert.deepEqual(evaluate(clean, accepted, acceptance), {
    problems: [],
    stale: [],
  });
});

test("rejects any production finding", () => {
  assert.equal(evaluate(accepted, accepted, acceptance).problems.length, 1);
});

test("rejects another advisory or a changed accepted one", () => {
  const other = report({
    minimatch: {
      via: [
        {
          ...advisory,
          source: 1,
          url: "https://github.com/advisories/GHSA-other",
        },
      ],
    },
  });
  assert.equal(evaluate(clean, other, acceptance).problems.length, 1);
  const higher = report({
    minimatch: { via: [{ ...advisory, severity: "high" }] },
  });
  assert.equal(evaluate(clean, higher, acceptance).problems.length, 1);
});

test("rejects a flagged package that is not listed", () => {
  const extra = report({
    minimatch: { via: [advisory] },
    vite: { via: ["minimatch"] },
  });
  assert.deepEqual(evaluate(clean, extra, acceptance).problems, [
    "unaccepted flagged package vite",
  ]);
});

test("reports an acceptance that is no longer needed", () => {
  assert.deepEqual(evaluate(clean, clean, acceptance).stale, [advisory.url]);
});
