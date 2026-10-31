// Dependency audit with exact owner-accepted exceptions (security/audit-acceptance.json).
// Production dependencies must have no findings. Development findings fail
// unless every flagged package and every root advisory is listed exactly.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

function audit(args) {
  const result = spawnSync("npm", ["audit", "--json", ...args], {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
  let report;
  try {
    report = JSON.parse(result.stdout);
  } catch {
    throw new Error("npm audit did not return a report");
  }
  if (
    report.auditReportVersion !== 2 ||
    typeof report.vulnerabilities !== "object" ||
    report.vulnerabilities === null
  ) {
    throw new Error("npm audit report is incomplete");
  }
  return report;
}

function roots(report) {
  const found = new Map();
  for (const entry of Object.values(report.vulnerabilities)) {
    for (const via of entry.via) {
      if (typeof via === "object") found.set(via.source, via);
    }
  }
  return found;
}

export function evaluate(production, development, acceptance) {
  const problems = [];
  if (Object.keys(production.vulnerabilities).length !== 0) {
    problems.push(
      "production dependencies have findings: " +
        Object.keys(production.vulnerabilities).join(", "),
    );
  }
  const accepted = new Map(
    acceptance.advisories.map((item) => [item.source, item]),
  );
  for (const [source, via] of roots(development)) {
    const item = accepted.get(source);
    if (
      !item ||
      item.url !== via.url ||
      item.name !== via.name ||
      item.severity !== via.severity ||
      item.range !== via.range
    ) {
      problems.push(
        `unaccepted advisory ${String(source)} ${String(via.name)} ${String(via.url)} (${String(via.severity)})`,
      );
    }
  }
  const packages = new Set(
    acceptance.advisories.flatMap((item) => item.packages),
  );
  for (const name of Object.keys(development.vulnerabilities)) {
    if (!packages.has(name))
      problems.push("unaccepted flagged package " + name);
  }
  const stale = acceptance.advisories
    .filter((item) => !roots(development).has(item.source))
    .map((item) => item.url);
  return { problems, stale };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const acceptance = JSON.parse(
    readFileSync(
      new URL("../security/audit-acceptance.json", import.meta.url),
      "utf8",
    ),
  );
  const { problems, stale } = evaluate(
    audit(["--omit=dev"]),
    audit([]),
    acceptance,
  );
  for (const url of stale)
    console.log("Accepted advisory no longer reported; remove it: " + url);
  if (problems.length !== 0) {
    for (const problem of problems) console.error(problem);
    process.exit(1);
  }
  console.log(
    `Dependency audit passed (${String(acceptance.advisories.length - stale.length)} accepted development advisory in use).`,
  );
}
