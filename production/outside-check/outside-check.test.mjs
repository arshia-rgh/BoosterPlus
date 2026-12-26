// Fake clock and fake answers; no request leaves this computer.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHmac, X509Certificate } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import net from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Duplex } from "node:stream";
import { test } from "node:test";
import tls from "node:tls";
import { certificateEnd, leaf } from "./certificate.mjs";
import { accept, certificates, deliver, judge, probe, signed, TARGETS } from "./check.mjs";

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
// 14:32 in Tehran on 26 December 2026.
const START = Date.UTC(2026, 11, 26, 11, 2);
const HOSTS = TARGETS.map(({ host }) => host);
const [SITE, ADMIN, PRO, MEDIA] = HOSTS;
const KEY = "a".repeat(64);
const down = (...hosts) => TARGETS.map(({ name, host }) => ({ name, host, reason: hosts.includes(host) ? "error 502" : null }));
const UP = down();
const ALL = down(...HOSTS);

/** Plays one round a minute from START and returns what each round said. */
function play(rounds, beat = () => undefined, state = {}) {
  return rounds.map((results, minute) => {
    state.outbox = [];
    const now = START + minute * MINUTE;
    judge(state, results, beat(now, minute), now);
    return state.outbox;
  });
}

test("one failure says nothing, two say it once, and the end says how long", () => {
  const said = play([UP, ALL, UP, ALL, ALL, ALL, ALL, UP, UP, UP]);
  assert.deepEqual(said.map((messages) => messages.length), [0, 0, 0, 0, 1, 0, 0, 0, 1, 0]);
  assert.equal(
    said[4][0],
    `Problem: all sites down
No PLAYORA address answers from outside.
${HOSTS.map((host) => `${host}: error 502`).join("\n")}
What to do: Ask the release manager to check the server now.
Since 14:35`,
  );
  assert.equal(said[8][0], "Solved after about 4 min: all sites down\nFrom 14:35 to 14:39.");
});

test("one good answer during an outage is not the end of it", () => {
  const said = play([ALL, ALL, UP, ALL, ALL, UP, ALL]);
  assert.deepEqual(said.map((messages) => messages.length), [0, 1, 0, 0, 0, 0, 0]);
});

test("one address is named, and the others are only called fine when they are", () => {
  const said = play([down(ADMIN), down(ADMIN), UP, UP]);
  assert.equal(
    said[1][0],
    `Problem: admin down
${ADMIN}: error 502
The other addresses answer.
What to do: Ask the release manager to check the server now.
Since 14:32`,
  );
  assert.equal(said[3][0], "Solved after about 2 min: admin down\nFrom 14:32 to 14:34.");
  const wider = play([down(ADMIN), down(ADMIN, PRO), down(ADMIN, PRO), down(PRO), UP, UP]);
  assert.doesNotMatch(wider[1][0], /other addresses answer/);
  assert.match(wider[2][0], /^Problem: Pro down\n/);
});

test("the whole site is only called down when no address answers", () => {
  const some = down(SITE, ADMIN, PRO);
  const said = play([some, ALL, down(ADMIN, PRO, MEDIA)]);
  assert.match(said[2][0], /^Problem: media down\n/);
  assert.doesNotMatch(said.flat().join(), /all sites|null/);
});

test("a failure before a long gap and one after it are not two in a row", () => {
  const state = {};
  const at = (minutes, results) => {
    state.outbox = [];
    judge(state, results, undefined, START + minutes * MINUTE);
    return state.outbox;
  };
  at(0, ALL);
  assert.deepEqual(at(4320, ALL), []);
  assert.match(at(4321, ALL)[0], /Since 14:32$/);
});

test("a server that cannot reach Telegram is reported once while it still sends signs of life", () => {
  const beat = (now) => ({ at: now, received: now, quietUntil: 0, undeliveredSince: START });
  assert.deepEqual(play(Array(9).fill(UP), beat), [
    ...Array(4).fill([]),
    [
      `Problem: server cannot reach Telegram
The server has something to report. The message follows when the connection is back.
What to do: Ask the release manager to read the monitor’s log on the server.
Since 14:32`,
    ],
    ...Array(4).fill([]),
  ]);
  // The server dies a minute after it said so: the outage is the only message.
  const last = (now, minute) => ({ at: 1, received: START + Math.min(minute, 1) * MINUTE, quietUntil: 0, undeliveredSince: START });
  const said = play([UP, UP, ...Array(9).fill(ALL)], last).flat();
  assert.equal(said.length, 1);
  assert.match(said[0], /^Problem: all sites down\n/);
});

test("addresses that went down together are solved together, others on their own", () => {
  const said = play([down(ADMIN, PRO), down(ADMIN, PRO), down(ADMIN, PRO, MEDIA), down(ADMIN, PRO, MEDIA), UP, UP]);
  assert.match(said[1][0], /^Problem: 2 sites down\nadmin.*\npro/);
  assert.deepEqual(said[5], [
    `Solved after about 4 min: 2 sites down\n${ADMIN}\n${PRO}\nFrom 14:32 to 14:36.`,
    "Solved after about 2 min: media down\nFrom 14:34 to 14:36.",
  ]);
});

test("all sites down ends under its own name when one address fell before the others", () => {
  const said = play([down(ADMIN), ALL, ALL, ALL, UP, UP, UP]);
  assert.match(said[1][0], /^Problem: admin down\n/);
  assert.match(said[2][0], /^Problem: all sites down\n[^]*Since 14:33$/);
  assert.deepEqual(said[5], [
    "Solved after about 4 min: admin down\nFrom 14:32 to 14:36.",
    "Solved after about 3 min: all sites down\nFrom 14:33 to 14:36.",
  ]);
  assert.deepEqual(said[6], []);
  // The same for addresses that fall one after another in a pause and are reported together.
  const beat = (now) => ({ at: now, received: now, quietUntil: START + 4 * MINUTE });
  const paused = play([down(ADMIN), down(ADMIN, PRO), ...Array(4).fill(down(ADMIN, PRO)), UP, UP], beat).flat();
  assert.equal(paused.length, 2);
  assert.match(paused[0], /^Problem: 2 sites down\n[^]*Since 14:33$/);
  assert.equal(paused[1], `Solved after about 5 min: 2 sites down\n${ADMIN}\n${PRO}\nFrom 14:33 to 14:38.`);
});

test("a partial recovery says what is still down, and each address is solved once", () => {
  const said = play([down(ADMIN), ALL, ALL, down(ADMIN, PRO), down(ADMIN, PRO), down(ADMIN), UP, UP]);
  assert.deepEqual(said[4], [
    `Solved after about 2 min: 2 sites down\n${SITE}\n${MEDIA}\nFrom 14:33 to 14:35.\nNot solved yet: ${ADMIN}, ${PRO}`,
  ]);
  // Admin has answered only once, so it is still named.
  assert.deepEqual(said[6], [`Solved after about 4 min: Pro down\nFrom 14:33 to 14:37.\nNot solved yet: ${ADMIN}`]);
  assert.deepEqual(said[7], ["Solved after about 6 min: admin down\nFrom 14:32 to 14:38."]);
});

test("an address that comes and goes while the others stay down does not fill the memory", () => {
  const state = {};
  const others = down(SITE, ADMIN, PRO);
  const said = play(Array.from({ length: 400 }, (_, minute) => (minute % 4 < 2 ? ALL : others)), undefined, state);
  assert.match(said[3][0], /^Solved after about 2 min: media down\n[^]*\nNot solved yet: /);
  assert.equal(state.problems.length, 1);
});

test("lengths are minutes, hours or days", () => {
  for (const [minutes, length, end] of [
    [59, "59 min", "15:31"],
    [60, "1 h", "15:32"],
    [125, "2 h 5 min", "16:37"],
    [600, "10 h", "27 Dec, 00:32"],
    [2880, "2 days", "28 Dec, 14:32"],
    [4300, "3 days", "29 Dec, 14:12"],
  ]) {
    const state = {};
    const at = (minute, results) => judge(state, results, undefined, START + minute * MINUTE);
    at(0, ALL);
    at(1, ALL);
    at(minutes, UP);
    at(minutes + 1, UP);
    const from = minutes >= 600 ? "26 Dec, 14:32" : "14:32";
    assert.equal(state.outbox.at(-1), `Solved after about ${length}: all sites down\nFrom ${from} to ${end}.`);
  }
});

test("a planned pause holds back the message, and an outage that outlasts it is reported", () => {
  const beat = (now) => ({ at: now, received: now, quietUntil: START + 5 * MINUTE });
  assert.deepEqual(play([ALL, ALL, ALL, UP, UP, UP, UP], beat).flat(), []);
  const said = play(Array(8).fill(ALL), beat);
  assert.deepEqual(said.map((messages) => messages.length), [0, 0, 0, 0, 0, 1, 0, 0]);
  assert.match(said[5][0], /Since 14:32$/);
});

test("a lost sign of life is reported once within five minutes, then its return", () => {
  const beat = (now, minute) => ({ at: 1, quietUntil: 0, received: minute < 7 ? START : now });
  const said = play(Array(9).fill(UP), beat);
  assert.deepEqual(said.map((messages) => messages.length), [0, 0, 0, 0, 1, 0, 0, 1, 0]);
  assert.equal(
    said[4][0],
    `Problem: server monitor silent
The server sends no sign of life. Until it does, other alerts may not arrive.
The sites answer from outside.
What to do: Ask the release manager to check the server’s monitor now.
Since 14:32`,
  );
  assert.equal(said[7][0], "Solved after about 7 min: server monitor silent\nFrom 14:32 to 14:39.");
});

test("no sign of life is expected before the first one, during a whole outage or a planned pause", () => {
  assert.deepEqual(play(Array(9).fill(UP)).flat(), []);
  const last = () => ({ at: 1, quietUntil: 0, received: START });
  // Down for eight rounds, then the server needs a few minutes to start its monitor.
  const outage = play([...Array(8).fill(ALL), UP, UP, UP], last).flat();
  assert.equal(outage.filter((text) => text.includes("monitor")).length, 0);
  // It is reported when the monitor stays silent after the site is back.
  assert.match(play([...Array(8).fill(ALL), ...Array(5).fill(UP)], last).at(-2)[0], /monitor silent/);
  const quiet = () => ({ at: 1, quietUntil: START + 8 * MINUTE, received: START });
  assert.deepEqual(play(Array(11).fill(UP), quiet).flat(), []);
  assert.doesNotMatch(play(Array(5).fill(down(ADMIN)), last)[4][0], /sites answer/);
});

test("a sign of life must be signed, fresh, new and complete", async () => {
  const body = JSON.stringify({ at: START, quiet_until: 0 });
  const mac = (text, key = KEY) => createHmac("sha256", key).update(text).digest("hex");
  assert.equal(await signed(body, mac(body), KEY), true);
  assert.equal(await signed(body + " ", mac(body), KEY), false);
  assert.equal(await signed(body, mac(body, "b".repeat(64)), KEY), false);
  assert.equal(await signed(body, "", KEY), false);
  for (const key of [undefined, "", "short"]) assert.equal(await signed(body, mac(body, key ?? ""), key), false);

  const beat = accept(body, undefined, START);
  assert.deepEqual(beat, { at: START, received: START, quietFrom: START, quietUntil: 0, undeliveredSince: null });
  // Agreed with the server's monitor (#267).
  const agreed = '{"at":1798250700000,"quiet_until":0,"undelivered":false}';
  // Made up: 0011…eeff twice. Built here because the secret scan takes the written-out form for a real key.
  const agreedKey = [..."0123456789abcdef"].map((digit) => digit + digit).join("").repeat(2);
  assert.equal(await signed(agreed, "2254e30224033a02a09bdf1ff88f6d5b6d39388d23b07656d64f3cfe05455a41", agreedKey), true);
  const stuck = (at, last) => accept(JSON.stringify({ at, quiet_until: 0, undelivered: true }), last, at);
  assert.equal(stuck(START + MINUTE, stuck(START, undefined)).undeliveredSince, START);
  assert.equal(accept(body, beat, START), null, "a copy");
  assert.equal(accept(body, undefined, START + 2 * MINUTE + 1), null, "too old");
  assert.equal(accept(body, undefined, START - 2 * MINUTE - 1), null, "from the future");
  for (const bad of ["", "null", "[]", "{}", '{"at":"1","quiet_until":0}', `{"at":${START}}`, `{"at":${START},"quiet_until":-1}`])
    assert.equal(accept(bad, undefined, START), null, bad);
  // A pause ends after an hour at most, and a later sign of life does not shorten it.
  const paused = accept(JSON.stringify({ at: START, quiet_until: START + DAY }), undefined, START);
  assert.equal(paused.quietUntil, START + 60 * MINUTE);
  assert.equal(accept(JSON.stringify({ at: START + 1, quiet_until: 0 }), paused, START + 1).quietUntil, paused.quietUntil);
});

test("a pause that is extended without end still ends after an hour, for ten minutes", () => {
  let last;
  let loud = 0;
  for (let minute = 0; minute < 1440; minute++) {
    const now = START + minute * MINUTE;
    last = accept(JSON.stringify({ at: now, quiet_until: now + DAY }), last, now);
    if (now >= last.quietUntil) loud++;
    else assert.ok(last.quietUntil - last.quietFrom <= 60 * MINUTE);
  }
  assert.equal(loud, 200);
});

test("only an answer of our own web server counts, on an address no cache knows", async () => {
  const answer = (status, policy = "script-src 'nonce-x'") => async () =>
    new Response(null, { status, headers: { "Content-Security-Policy": policy } });
  assert.equal(await probe(TARGETS[0], START, answer(200)), null);
  assert.equal(await probe(TARGETS[3], START, answer(404)), null);
  assert.equal(await probe(TARGETS[0], START, answer(522)), "error 522");
  assert.equal(await probe(TARGETS[0], START, answer(403)), "error 403");
  assert.equal(await probe(TARGETS[0], START, answer(302)), "unexpected answer");
  assert.equal(await probe(TARGETS[3], START, answer(404, "default-src 'none'")), "unexpected answer");
  assert.equal(await probe(TARGETS[0], START, async () => new Response("copy")), "unexpected answer");
  assert.equal(await probe(TARGETS[0], START, async () => Promise.reject(new Error("refused"))), "no answer");
  const asked = [];
  const record = async (url, options) => asked.push([url, options.redirect]) && new Response();
  await probe(TARGETS[0], 1, record);
  await probe(TARGETS[0], 2, record);
  assert.deepEqual(asked, [
    [`https://${SITE}/games?outside-check=1`, "manual"],
    [`https://${SITE}/games?outside-check=2`, "manual"],
  ]);
});

test("a certificate with less than 14 days left is reported once, the next one again", async () => {
  const state = {};
  const ends = Object.fromEntries(HOSTS.map((host) => [host, START + 60 * DAY]));
  const asked = [];
  const round = async (now) => {
    state.outbox = [];
    await certificates(state, TARGETS, now, async (host, via) => {
      asked.push([host, via]);
      return ends[host];
    });
    return state.outbox;
  };
  ends[ADMIN] = START + 14 * DAY;
  assert.deepEqual(await round(START), []);
  assert.deepEqual(asked, [[SITE, ADMIN], [ADMIN, ADMIN], [PRO, PRO], [MEDIA, MEDIA]]);
  assert.deepEqual(await round(START + MINUTE), []);
  assert.equal(asked.length, 4, "once a day");
  assert.deepEqual(await round(START + DAY), [
    `Problem: certificate ends in 13 days
${ADMIN}: until 9 Jan 2027
It should have renewed already. After that day visitors see a security warning.
What to do: Ask the release manager to renew it.`,
  ]);
  assert.deepEqual(await round(START + 2 * DAY), []);
  ends[ADMIN] = START + 10 * DAY;
  ends[PRO] = START + 2 * DAY;
  const [several] = await round(START + 3 * DAY);
  assert.equal(
    several,
    `Problem: certificate ended
${PRO}: ended 28 Dec 2026
${ADMIN}: until 5 Jan 2027
They should have renewed already. Visitors see a security warning now.
What to do: Ask the release manager to renew them.`,
  );
  ends[PRO] = ends[ADMIN] = START + 12 * DAY;
  assert.match((await round(START + 3 * DAY + 60 * MINUTE)).join(), /^$/, "read again a day later");
  ends[MEDIA] = START + 4.5 * DAY;
  assert.match((await round(START + 4 * DAY))[0], /^Problem: certificate ends within a day\nmedia[^]*They should have renewed already\. After these dates visitors see a security warning\./);
});

test("a certificate that cannot be read for two days is reported once", async () => {
  const state = {};
  let said = 0;
  for (let hour = 0; hour < 72; hour++) {
    state.outbox = [];
    await certificates(state, [TARGETS[1]], START + hour * 60 * MINUTE, async () => {
      throw new Error("refused");
    });
    if (!state.outbox.length) continue;
    said++;
    assert.equal(hour, 48);
    assert.match(state.outbox[0], /^Problem: certificate date unknown\nadmin.*: not read since 26 Dec 2026\n/);
  }
  assert.equal(said, 1);
});

test("a message waits until Telegram takes it, and the token reaches no log", async (context) => {
  const logged = [];
  context.mock.method(console, "error", (...parts) => logged.push(parts.join(" ")));
  const env = { TELEGRAM_BOT_TOKEN: "made-up-token", TELEGRAM_CHAT_ID: "made-up-chat" };
  const state = { outbox: ["first\nfact", "second\nfact"] };
  await deliver(state, {}, async () => assert.fail("no request without a token"));
  await deliver(state, env, async (url) => Promise.reject(new Error(url)));
  await deliver(state, env, async () => new Response(null, { status: 429 }));
  assert.deepEqual(state.outbox, ["first\nfact", "second\nfact"]);
  const sent = [];
  await deliver(state, env, async (url, { body }) => sent.push([url, JSON.parse(body)]) && new Response("{}"));
  assert.deepEqual(state.outbox, []);
  assert.deepEqual(sent.map(([, { text }]) => text), ["first\nfact", "second\nfact"]);
  assert.equal(sent[0][0], "https://api.telegram.org/botmade-up-token/sendMessage");
  assert.equal(sent[0][1].chat_id, "made-up-chat");
  assert.deepEqual(sent[0][1].entities, [{ type: "bold", offset: 0, length: 5 }]);
  assert.deepEqual(logged, ["Telegram did not take a message: no answer", "Telegram did not take a message: 429"]);
});

test("a group that became a supergroup still gets every message", async (context) => {
  const logged = [];
  context.mock.method(console, "error", (...parts) => logged.push(parts.join(" ")));
  const chats = [];
  const telegram = (parameters, status = 400) => async (_, { body }) => {
    const { chat_id: chat } = JSON.parse(body);
    chats.push(chat);
    return chat === -10042 ? new Response("{}") : new Response(JSON.stringify({ parameters }), { status });
  };
  // Telegram does not document the status of this refusal.
  const moved = telegram({ migrate_to_chat_id: -10042 }, 403);
  const state = { outbox: ["first\nfact", "second\nfact"] };
  await deliver(state, { TELEGRAM_BOT_TOKEN: "made-up-token", TELEGRAM_CHAT_ID: "-42" }, moved);
  assert.deepEqual([state.outbox, chats], [[], ["-42", -10042, -10042]]);
  // A second new number, none, and a private chat: refused as before, once a minute.
  for (const [chat, answer] of [["-42", telegram({ migrate_to_chat_id: -5 })], ["-42", telegram()], ["42", moved]]) {
    chats.length = 0;
    const waiting = { outbox: ["first\nfact"] };
    await deliver(waiting, { TELEGRAM_BOT_TOKEN: "made-up-token", TELEGRAM_CHAT_ID: chat }, answer);
    assert.equal(waiting.outbox.length, 1);
    assert.ok(chats.length <= 2);
  }
  assert.equal(logged.filter((line) => /^Telegram did not take a message: 40[03]$/.test(line)).length, 3);
  assert.ok(!logged.join().includes("42"));
});

test("the certificate reader reads the end date a real TLS server presents", async () => {
  const folder = mkdtempSync(join(tmpdir(), "outside-check-"));
  const servers = [];
  try {
    for (const [name, key] of [
      ["ecdsa", ["-newkey", "ec", "-pkeyopt", "ec_paramgen_curve:prime256v1"]],
      ["rsa", ["-newkey", "rsa:2048"]],
    ]) {
      const [keyFile, file] = [join(folder, name + ".key"), join(folder, name + ".crt")];
      execFileSync("openssl", ["req", "-x509", ...key, "-nodes", "-days", "13", "-subj", "/CN=" + name, "-keyout", keyFile, "-out", file], { stdio: "ignore" });
      const pem = readFileSync(file);
      const names = [];
      const server = tls.createServer({ key: readFileSync(keyFile), cert: pem, SNICallback: (asked, done) => done(null, names.push(asked) && null) });
      server.on("tlsClientError", () => {});
      await new Promise((ready) => server.listen(0, "127.0.0.1", ready));
      servers.push(server);
      const connect = ({ hostname, port }) => {
        assert.deepEqual([hostname, port], [ADMIN, 443]);
        const socket = net.connect(server.address().port, "127.0.0.1");
        socket.on("error", () => {});
        return Object.assign(Duplex.toWeb(socket), { close: () => socket.destroy() });
      };
      assert.equal(await certificateEnd(SITE, ADMIN, connect), Date.parse(new X509Certificate(pem).validTo), name);
      assert.deepEqual(names, [SITE]);
    }
  } finally {
    for (const server of servers) server.close();
    rmSync(folder, { recursive: true });
  }
});

test("the certificate reader gives up on a refusal, silence and nonsense", async () => {
  const connect = (chunks, end = true) => () => ({
    writable: new WritableStream(),
    readable: new ReadableStream({
      start(controller) {
        for (const chunk of chunks) controller.enqueue(Uint8Array.from(chunk));
        if (end) controller.close();
      },
    }),
    close() {},
  });
  await assert.rejects(certificateEnd(SITE, ADMIN, connect([[21, 3, 3, 0, 2, 2, 40]])), /refused/);
  await assert.rejects(certificateEnd(SITE, ADMIN, connect([])), /no certificate/);
  await assert.rejects(certificateEnd(SITE, ADMIN, connect([], false), 20), /in time/);
  const hanging = () => ({ ...connect([], false)(), close: () => new Promise(() => {}) });
  await assert.rejects(certificateEnd(SITE, ADMIN, hanging, 20), /in time/, "a close that never ends");
  await assert.rejects(certificateEnd(SITE, ADMIN, connect([[22, 3, 3, 0, 13, 11, 0, 0, 9, 0, 0, 6, 0, 0, 3, 48, 1, 0]])), /end date/);
  assert.equal(leaf([22, 3, 3, 0, 9, 11]), null, "a part of a message waits for the rest");
});

test("the Worker refuses everything but a signed sign of life, and runs a round", async (context) => {
  const stubs = {
    "cloudflare:sockets": "export const connect = () => { throw new Error('no network'); };",
    "cloudflare:workers": "export class DurableObject { constructor(ctx, env) { this.ctx = ctx; this.env = env; } }",
  };
  const hooks = registerHooks({
    resolve: (name, info, next) => (stubs[name] ? { url: name, shortCircuit: true } : next(name, info)),
    load: (url, info, next) => (stubs[url] ? { format: "module", source: stubs[url], shortCircuit: true } : next(url, info)),
  });
  const { default: worker, OutsideCheck } = await import("./worker.mjs");
  hooks.deregister();

  const values = new Map();
  const storage = {
    get: async (name) => structuredClone(values.get(name)),
    put: async (name, value) => void values.set(name, structuredClone(value)),
  };
  const env = { OUTSIDE_CHECK_KEY: KEY, TELEGRAM_BOT_TOKEN: "made-up-token", TELEGRAM_CHAT_ID: "made-up-chat" };
  const object = new OutsideCheck({ storage }, env);
  env.CHECK = { idFromName: (name) => name, get: () => object };
  context.mock.timers.enable({ apis: ["Date"], now: START });

  const send = async (body, { method = "POST", signature = createHmac("sha256", KEY).update(body).digest("hex") } = {}) => {
    const init = { method, headers: { "X-Playora-Signature": signature, "Content-Length": String(body.length) } };
    if (method === "POST") init.body = body;
    const response = await worker.fetch(new Request("https://check.example/", init), env);
    return [response.status, await response.text()];
  };
  const alive = (at) => JSON.stringify({ at, quiet_until: 0 });
  assert.deepEqual(await send(alive(START), { method: "GET" }), [403, ""]);
  assert.deepEqual(await send(alive(START), { signature: "0".repeat(64) }), [403, ""]);
  assert.deepEqual(await send(alive(START) + " ".repeat(256)), [403, ""]);
  assert.deepEqual(await send(""), [403, ""]);
  assert.equal(values.size, 0);
  assert.deepEqual(await send(alive(START)), [200, '{"checked_at":0}']);
  assert.deepEqual(await send(alive(START)), [403, ""], "a copy");
  const copies = await Promise.all([1, 2, 3].map(() => send(alive(START + 1))));
  assert.equal(copies.filter(([status]) => status === 200).length, 1, "copies at the same moment");

  const messages = [];
  context.mock.method(globalThis, "fetch", async (url, options) => {
    if (!url.startsWith("https://api.telegram.org/")) return new Response(null, { status: 502 });
    messages.push(JSON.parse(options.body).text);
    return new Response("{}");
  });
  await Promise.all([worker.scheduled({}, env), worker.scheduled({}, env)]);
  assert.deepEqual(messages, [], "two rounds at once count as one");
  context.mock.timers.tick(MINUTE);
  await worker.scheduled({}, env);
  assert.equal(messages.length, 1);
  assert.match(messages[0], /^Problem: all sites down\n/);
  assert.deepEqual(values.get("state").outbox, []);
  assert.deepEqual(await send(alive(START + MINUTE)), [200, `{"checked_at":${START + MINUTE}}`]);
});
