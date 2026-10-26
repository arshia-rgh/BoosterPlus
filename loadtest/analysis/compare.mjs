import { readFile } from "node:fs/promises";
const files = process.argv.slice(2);
if (files.length < 2) throw new Error("Pass report.json from at least two labeled capacity configurations");
const reports = await Promise.all(files.map(async (p) => JSON.parse(await readFile(p, "utf8"))));
if (reports.some((r) => r.metadata.profile !== "scalability" || !r.metadata.capacity_label))
  throw new Error("Only labeled scalability runs may be compared");
if (
  new Set(
    reports.map((r) => r.metadata.source_revision + ":" + r.metadata.source_hash + ":" + r.metadata.workload_hash),
  ).size !== 1
)
  throw new Error("Source revisions differ");
console.log(
  JSON.stringify(
    reports.map((r) => ({
      capacity: r.metadata.capacity_label,
      verdict: r.verdict,
      dropped: r.dropped_iterations,
      flows: r.flows,
      rows: r.rows,
    })),
    null,
    2,
  ),
);
