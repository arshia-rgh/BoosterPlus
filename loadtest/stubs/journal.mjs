// Incremental, append-only local evidence. No complete-state rewrite on a
// request path. Replay is streaming and refuses an incomplete/corrupt tail.
import fs from "node:fs";
import path from "node:path";
import { privateDirectory, readPrivateJSON, writePrivateJSON } from "../seed/private-files.mjs";

const SECTIONS = new Set([
  "config",
  "invoices",
  "payments",
  "payouts",
  "orders",
  "codes",
  "grants",
  "counters",
  "products",
]);
const MAX_FILE = 2 * 1024 * 1024 * 1024,
  MAX_LINE = 1024 * 1024,
  MAX_RECORDS = 1000000;
const safeKey = (key) =>
  typeof key === "string" &&
  key.length > 0 &&
  key.length <= 1024 &&
  !["__proto__", "prototype", "constructor"].includes(key);
export function openJournal(root, service, marker, fresh) {
  privateDirectory(root);
  const snapshot = path.join(root, `${service}.json`),
    file = path.join(root, `${service}.journal.ndjson`);
  const lock = path.join(root, `${service}.lock`);
  const lockFD = fs.openSync(
    lock,
    fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW,
    0o600,
  );
  fs.writeFileSync(lockFD, JSON.stringify({ marker, service, pid: process.pid }));
  fs.closeSync(lockFD);
  process.once("exit", () => {
    try {
      fs.unlinkSync(lock);
    } catch {
      /* A crash leaves a lock requiring explicit offline inspection. */
    }
  });
  if (!fs.existsSync(snapshot)) writePrivateJSON(snapshot, fresh);
  const state = readPrivateJSON(snapshot);
  if (
    state.version !== 1 ||
    state.marker !== marker ||
    state.service !== service ||
    !Number.isSafeInteger(state.seq) ||
    state.seq < 10000
  )
    throw new Error("Stub snapshot marker/version mismatch");
  for (const section of SECTIONS)
    if (
      section === "products"
        ? !Array.isArray(state.products)
        : !state[section] || typeof state[section] !== "object" || Array.isArray(state[section])
    )
      throw new Error("Invalid stub snapshot section");
  const products = new Map(state.products.map((row) => [row.id, row]));
  let revision = 0,
    journalBytes = 0,
    failed = false;
  function apply(op) {
    if (!SECTIONS.has(op.section) || !safeKey(op.key) || typeof op.remove !== "boolean")
      throw new Error("Invalid journal operation");
    if (op.section === "products") {
      if (op.remove || !op.value || op.value.id !== op.key) throw new Error("Invalid product journal record");
      products.set(op.key, op.value);
      return;
    }
    if (op.remove) delete state[op.section][op.key];
    else state[op.section][op.key] = op.value;
  }
  if (fs.existsSync(file)) {
    const fd = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW);
    try {
      const info = fs.fstatSync(fd);
      if (
        !info.isFile() ||
        (info.mode & 0o077) !== 0 ||
        (process.getuid && info.uid !== process.getuid()) ||
        info.size > MAX_FILE
      )
        throw new Error("Private bounded journal required");
      journalBytes = info.size;
      const chunk = Buffer.alloc(65536);
      let pending = Buffer.alloc(0),
        first = true,
        bytes;
      while ((bytes = fs.readSync(fd, chunk, 0, chunk.length, null)) > 0) {
        pending = Buffer.concat([pending, chunk.subarray(0, bytes)]);
        let end;
        while ((end = pending.indexOf(10)) !== -1) {
          if (end > MAX_LINE) throw new Error("Journal line exceeds bound");
          const row = JSON.parse(pending.subarray(0, end).toString("utf8"));
          pending = pending.subarray(end + 1);
          if (first) {
            if (
              row.kind !== "playora-loadtest-stub-journal" ||
              row.version !== 1 ||
              row.marker !== marker ||
              row.service !== service
            )
              throw new Error("Journal marker mismatch");
            first = false;
            continue;
          }
          if (
            row.revision !== revision + 1 ||
            !Number.isSafeInteger(row.seq) ||
            row.seq < state.seq ||
            !Array.isArray(row.operations) ||
            row.operations.length > 10000
          )
            throw new Error("Invalid journal sequence");
          for (const op of row.operations) apply(op);
          state.seq = row.seq;
          revision = row.revision;
        }
        if (pending.length > MAX_LINE) throw new Error("Journal line exceeds bound");
      }
      if (first || pending.length)
        throw new Error("Incomplete journal tail: preserve evidence and recover offline before restarting");
    } finally {
      fs.closeSync(fd);
    }
  }
  state.products = [...products.values()];
  const productPositions = new Map(state.products.map((row, index) => [row.id, index]));
  for (const section of SECTIONS)
    if (Object.keys(state[section]).length > MAX_RECORDS) throw new Error("Stub record bound exceeded");
  const append = fs.openSync(
    file,
    fs.constants.O_CREAT | fs.constants.O_APPEND | fs.constants.O_WRONLY | fs.constants.O_NOFOLLOW,
    0o600,
  );
  const info = fs.fstatSync(append);
  if (!info.isFile() || (info.mode & 0o077) !== 0 || (process.getuid && info.uid !== process.getuid()))
    throw new Error("Journal ownership mismatch");
  function write(line) {
    const bytes = Buffer.byteLength(line);
    if (bytes > MAX_LINE || journalBytes + bytes > MAX_FILE) throw new Error("Journal capacity exceeded");
    fs.writeFileSync(append, line);
    fs.fsyncSync(append);
    journalBytes += bytes;
  }
  if (journalBytes === 0)
    write(JSON.stringify({ kind: "playora-loadtest-stub-journal", version: 1, marker, service }) + "\n");
  const invoiceRefs = new Map(),
    paymentInvoices = new Map(),
    paymentRefs = new Map(),
    orderRefs = new Map(),
    payoutBatches = new Map();
  const paymentIDs = [],
    orderIDs = [],
    invoiceIDs = [],
    payoutIDs = [];
  function index(map, key, id) {
    if (!map.has(key)) map.set(key, new Set());
    map.get(key).add(id);
  }
  function unindex(map, key, id) {
    map.get(key)?.delete(id);
    if (map.get(key)?.size === 0) map.delete(key);
  }
  function indexed(section, key, old, row) {
    if (section === "invoices") {
      if (old) unindex(invoiceRefs, old.order_id, key);
      else invoiceIDs.push(key);
      if (row) index(invoiceRefs, row.order_id, key);
    }
    if (section === "payments") {
      if (old) {
        unindex(paymentInvoices, old.invoice_id, key);
        unindex(paymentRefs, old.order_id, key);
      } else paymentIDs.push(key);
      if (row) {
        index(paymentInvoices, row.invoice_id, key);
        index(paymentRefs, row.order_id, key);
      }
    }
    if (section === "orders") {
      if (old) unindex(orderRefs, old.externalId, key);
      else orderIDs.push(key);
      if (row) index(orderRefs, row.externalId, key);
    }
    if (section === "payouts") {
      if (old) unindex(payoutBatches, old.batch_withdrawal_id, key);
      else payoutIDs.push(key);
      if (row) index(payoutBatches, row.batch_withdrawal_id, key);
    }
  }
  for (const section of ["invoices", "payments", "orders", "payouts"])
    for (const [key, row] of Object.entries(state[section])) indexed(section, key, null, row);
  paymentIDs.sort(
    (a, b) =>
      Date.parse(state.payments[a].created_at) - Date.parse(state.payments[b].created_at) || Number(a) - Number(b),
  );
  const counts = new Map([...SECTIONS].map((section) => [section, Object.keys(state[section]).length]));
  const dirty = new Map();
  function mark(section, key, remove = false) {
    dirty.set(section + "\0" + key, { section, key, remove });
  }
  function put(section, key, value) {
    if (failed || !SECTIONS.has(section) || section === "products" || !safeKey(String(key)))
      throw new Error("Invalid journal mutation");
    key = String(key);
    const exists = Object.hasOwn(state[section], key),
      old = state[section][key];
    if (!exists && counts.get(section) >= MAX_RECORDS) throw new Error("Stub record capacity exceeded");
    indexed(section, key, old, value);
    if (!exists) counts.set(section, counts.get(section) + 1);
    state[section][key] = value;
    mark(section, key);
  }
  function remove(section, key) {
    if (failed || !["codes", "grants"].includes(section) || !safeKey(key)) throw new Error("Invalid journal deletion");
    if (Object.hasOwn(state[section], key)) {
      delete state[section][key];
      counts.set(section, counts.get(section) - 1);
      mark(section, key, true);
    }
  }
  function product(row) {
    if (failed || !safeKey(row.id) || (products.size >= 100000 && !products.has(row.id)))
      throw new Error("Product capacity exceeded");
    if (!products.has(row.id)) {
      productPositions.set(row.id, state.products.length);
      state.products.push(row);
    } else state.products[productPositions.get(row.id)] = row;
    products.set(row.id, row);
    mark("products", row.id);
  }
  return {
    state,
    put,
    remove,
    product,
    productByID: (id) => products.get(id),
    healthy: () => !failed,
    assertHealthy() {
      if (failed) throw new Error("Journal persistence failed");
    },
    increment(key) {
      put("counters", key, (state.counters[key] ?? 0) + 1);
    },
    nextID() {
      if (state.seq >= Number.MAX_SAFE_INTEGER) throw new Error("Stub ID capacity exceeded");
      return String(++state.seq);
    },
    patchConfig(value) {
      for (const [key, item] of Object.entries(value)) put("config", key, item);
    },
    save() {
      if (failed) throw new Error("Journal persistence previously failed");
      const operations = [...dirty.values()].map((op) => ({
        ...op,
        ...(op.remove ? {} : { value: op.section === "products" ? products.get(op.key) : state[op.section][op.key] }),
      }));
      try {
        write(JSON.stringify({ revision: revision + 1, seq: state.seq, operations }) + "\n");
        revision++;
        dirty.clear();
      } catch (error) {
        failed = true;
        throw error;
      }
    },
    invoices(attempt) {
      const ids = attempt ? [...(invoiceRefs.get(attempt) ?? [])] : invoiceIDs;
      return { total: ids.length, items: ids.slice(0, 100).map((id) => state.invoices[id]) };
    },
    paymentPage(page) {
      const end = Math.max(0, paymentIDs.length - page * 50);
      return {
        data: paymentIDs
          .slice(Math.max(0, end - 50), end)
          .reverse()
          .map((id) => state.payments[id]),
        pagesCount: Math.ceil(paymentIDs.length / 50),
      };
    },
    orderPage(offset) {
      return orderIDs.slice(offset, offset + 100).map((id) => state.orders[id]);
    },
    payoutsForBatch(batch) {
      return [...(payoutBatches.get(batch) ?? [])].slice(0, 100).map((id) => state.payouts[id]);
    },
    payoutPage(page) {
      const end = Math.max(0, payoutIDs.length - page * 50);
      return {
        payouts: payoutIDs
          .slice(Math.max(0, end - 50), end)
          .reverse()
          .map((id) => state.payouts[id]),
        pagesCount: Math.ceil(payoutIDs.length / 50),
      };
    },
    stats(attempt, reference, invoice) {
      return {
        invoices: attempt ? (invoiceRefs.get(attempt)?.size ?? 0) : invoiceIDs.length,
        orders: reference ? (orderRefs.get(reference)?.size ?? 0) : orderIDs.length,
        payments: invoice
          ? (paymentInvoices.get(invoice)?.size ?? 0)
          : attempt
            ? (paymentRefs.get(attempt)?.size ?? 0)
            : paymentIDs.length,
        journal_bytes: journalBytes,
        journal_revisions: revision,
      };
    },
  };
}
