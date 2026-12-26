// The outside check without its Cloudflare parts, so the tests run in plain Node.
// Runbook: production/OUTSIDE_CHECK.md

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const SILENT_AFTER = 4 * MINUTE;
const CERTIFICATE_WARNING = 14 * DAY;
const TIMEOUT = 10_000;

// `via` is the name to connect to for the certificate: Cloudflare refuses plain
// connections to its own addresses, and admin. is the same server.
export const TARGETS = [
  { name: "customer site", host: "playoragames.com", path: "/games", status: 200, via: "admin.playoragames.com" },
  { name: "admin", host: "admin.playoragames.com", path: "/login", status: 200 },
  { name: "Pro", host: "pro.playoragames.com", path: "/login", status: 200 },
  // No such video: the 404 comes from the API, through the web server.
  { name: "media", host: "media.playoragames.com", path: "/api/v1/videos/00000000-0000-0000-0000-000000000000", status: 404 },
];

/** Null when the address answers as our server does, else a short reason. */
export async function probe(target, now, fetcher) {
  try {
    // A new address every time: a stored copy never answers for the server.
    const url = target.url ?? `https://${target.host}${target.path}?outside-check=${now}`;
    const response = await fetcher(url, {
      redirect: "manual",
      headers: { "User-Agent": "PLAYORA-outside-check/1" },
      signal: AbortSignal.timeout(TIMEOUT),
    });
    await response.body?.cancel().catch(() => {});
    if (response.status !== target.status)
      return response.status >= 400 ? `error ${response.status}` : "unexpected answer";
    // Only our web server sends this header; Cloudflare and the gateway alone do not.
    if (!target.url && !response.headers.get("Content-Security-Policy")?.includes("nonce-"))
      return "unexpected answer";
    return null;
  } catch {
    return "no answer";
  }
}

/** The stored sign of life after this one, or null when it is refused. */
export function accept(body, last, now) {
  let value;
  try {
    value = JSON.parse(body);
  } catch {
    return null;
  }
  const { at, quiet_until: quietUntil } = value ?? {};
  if (!Number.isSafeInteger(at) || !Number.isSafeInteger(quietUntil) || quietUntil < 0) return null;
  // Fresh and newer than the last one, so a copied message is worthless.
  if (Math.abs(now - at) > 2 * MINUTE || at <= (last?.at ?? 0)) return null;
  // One pause lasts an hour at most, however often it is extended, and the next
  // one starts ten minutes later at the earliest: nothing can hide an outage for good.
  const quietFrom = now < (last?.quietUntil ?? 0) + 10 * MINUTE ? last.quietFrom : now;
  return {
    at,
    received: now,
    quietFrom,
    quietUntil: Math.max(last?.quietUntil ?? 0, Math.min(quietUntil, quietFrom + HOUR)),
    // Since when the server cannot deliver its own messages, or null.
    undeliveredSince: value.undelivered === true ? (last?.undeliveredSince ?? now) : null,
  };
}

export async function signed(body, signature, key) {
  // Without a full-length key nothing is accepted.
  if (!/^[0-9a-f]{64}$/.test(key ?? "") || !/^[0-9a-f]{64}$/.test(signature)) return false;
  const bytes = new TextEncoder();
  const secret = await crypto.subtle.importKey("raw", bytes.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
  const mac = Uint8Array.from(signature.match(/../g), (pair) => parseInt(pair, 16));
  return crypto.subtle.verify("HMAC", secret, mac, bytes.encode(body));
}

const format = (options) => {
  const formatter = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tehran", hourCycle: "h23", ...options });
  return (at) => formatter.format(at);
};
const time = format({ hour: "2-digit", minute: "2-digit" });
const dayTime = format({ day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const date = format({ day: "numeric", month: "short", year: "numeric" });
const clock = (at, now) => (date(at) === date(now) ? time(at) : dayTime(at));

function lasted(length) {
  const minutes = Math.max(1, Math.round(length / MINUTE));
  if (minutes < 60) return `${minutes} min`;
  if (minutes >= 48 * 60) return `${Math.round(minutes / 1440)} days`;
  return `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}
// "about": an address is only asked once a minute.
function solved(state, from, to, now, problem, sites, open) {
  // Over midnight both ends carry their date.
  const at = date(from) === date(now) ? time : dayTime;
  say(state, `Solved after about ${lasted(to - from)}: ${problem}`, sites, `From ${at(from)} to ${at(to)}.`, open);
}
const ask = (what) => `What to do: Ask the release manager to ${what}.`;

/** Updates the state from one round of answers and queues the messages it causes. */
export function judge(state, results, beat, now) {
  const quiet = now < (beat?.quietUntil ?? 0);
  const before = state.hosts ?? {};
  // After a gap the last answer is too old to make "two in a row".
  const gap = now - (state.checkedAt ?? now) > 5 * MINUTE;
  state.checkedAt = now;
  state.hosts = {};
  const fell = [];
  const rose = [];
  for (const { name, host, reason } of results) {
    const row = (state.hosts[host] = before[host] ?? { name, host, down: false, count: 0 });
    row.reason = reason;
    if (gap) row.count = 0;
    if (Boolean(reason) === row.down) {
      row.count = 0;
      continue;
    }
    if (row.count++ === 0) row.changed = now;
    // Two answers in a row, both ways. A planned pause only holds back "down".
    if (row.count < 2 || (quiet && !row.down)) continue;
    row.down = !row.down;
    row.count = 0;
    if (row.down) row.downAt = row.changed;
    (row.down ? fell : rose).push(row);
  }
  const rows = Object.values(state.hosts);
  const named = (list) =>
    list.length === rows.length ? "all sites down" : `${list.length === 1 ? list[0].name : `${list.length} sites`} down`;
  if (fell.length) {
    const whole = rows.every((row) => row.down && row.reason);
    const listed = whole ? rows : fell;
    // Before this moment not all of them were down.
    const since = Math.max(...listed.map((row) => row.downAt));
    (state.problems ??= []).push({ since, hosts: listed.map((row) => row.host) });
    say(
      state,
      `Problem: ${named(listed)}`,
      whole && "No PLAYORA address answers from outside.",
      ...listed.map((row) => `${row.host}: ${row.reason}`),
      !whole && rows.every((row) => fell.includes(row) || !row.reason) && "The other addresses answer.",
      ask("check the server now"),
      `Since ${clock(since, now)}`,
    );
  }
  // What was reported together and comes back together is one message.
  // One good answer is not the end yet: whoever is not solved is named, or the owner believes all is well.
  const open = rows.filter((row) => row.down).map((row) => row.host);
  const told = new Set();
  for (const problem of state.problems ?? []) {
    const back = rose.filter((row) => problem.hosts.includes(row.host));
    const hosts = back.map((row) => row.host).join("\n");
    problem.hosts = problem.hosts.filter((host) => state.hosts[host]?.down);
    // The same addresses in a later problem: the older one has said it.
    if (!hosts || told.has(hosts)) continue;
    told.add(hosts);
    solved(
      state,
      problem.since,
      back[0].changed,
      now,
      named(back),
      back.length > 1 && back.length < rows.length && hosts,
      open.length > 0 && `Not solved yet: ${open.join(", ")}`,
    );
  }
  // The older of two equal problems speaks for both; without this a flapping address adds one each time.
  const sets = state.problems?.map(({ hosts }) => hosts.join()) ?? [];
  state.problems = state.problems?.filter((_, index) => sets[index] && sets.indexOf(sets[index]) === index);

  // A dead server sends no sign of life either: that is one problem, not two.
  if (quiet || results.every(({ reason }) => reason)) state.excused = now;
  if (!beat) return; // The monitor is not set up yet.
  if (state.silentSince && beat.received > state.silentSince) {
    solved(state, state.silentSince, beat.received, now, "server monitor silent");
    delete state.silentSince;
  } else if (!state.silentSince && now - Math.max(beat.received, state.excused ?? 0) >= SILENT_AFTER) {
    state.silentSince = beat.received;
    say(
      state,
      "Problem: server monitor silent",
      "The server sends no sign of life. Until it does, other alerts may not arrive.",
      results.every(({ reason }) => !reason) && "The sites answer from outside.",
      ask("check the server’s monitor now"),
      `Since ${clock(beat.received, now)}`,
    );
  }
  const { undeliveredSince } = beat;
  // Measured by the signs of life themselves: an old one says nothing about now.
  if (undeliveredSince && beat.received - undeliveredSince >= SILENT_AFTER && state.undeliveredTold !== undeliveredSince) {
    state.undeliveredTold = undeliveredSince;
    say(
      state,
      "Problem: server cannot reach Telegram",
      "The server has something to report. The message follows when the connection is back.",
      ask("read the monitor’s log on the server"),
      `Since ${clock(undeliveredSince, now)}`,
    );
  }
}

/** Reads each certificate once a day; `read` returns its end date. */
export async function certificates(state, targets, now, read) {
  state.certificates ??= {};
  const ending = [];
  const unread = [];
  await Promise.all(
    targets.filter(({ url }) => !url).map(async ({ host, via }) => {
      const row = (state.certificates[host] ??= { readAt: now, next: 0 });
      if (now < row.next) return;
      try {
        row.until = await read(host, via ?? host);
        Object.assign(row, { readAt: now, next: now + DAY, unread: false });
      } catch {
        row.next = now + HOUR;
        if (row.unread || now - row.readAt < 2 * DAY) return;
        row.unread = true;
        unread.push(`${host}: not read since ${date(row.readAt)}`);
        return;
      }
      const left = row.until - now;
      if (left >= CERTIFICATE_WARNING || row.warned === row.until) return;
      row.warned = row.until;
      ending.push({ left, line: `${host}: ${left < 0 ? "ended" : "until"} ${date(row.until)}` });
    }),
  );
  if (ending.length) {
    ending.sort((one, other) => one.left - other.left);
    const days = Math.floor(ending[0].left / DAY);
    const many = ending.length > 1;
    let ends = `ends in ${days} ${days === 1 ? "day" : "days"}`;
    if (days === 0) ends = "ends within a day";
    if (days < 0) ends = "ended";
    const warning = days < 0 ? "Visitors see a security warning now." : `After ${many ? "these dates" : "that day"} visitors see a security warning.`;
    say(
      state,
      `Problem: certificate ${ends}`,
      ...ending.map(({ line }) => line),
      `${many ? "They" : "It"} should have renewed already. ${warning}`,
      ask(`renew ${many ? "them" : "it"}`),
    );
  }
  if (unread.length) {
    const s = unread.length > 1 ? "s" : "";
    say(state, "Problem: certificate date unknown", ...unread.sort(), `The site${s} may still work.`, ask(`check the certificate${s}`));
  }
}

/** The first line is the title. Lines that are false are left out. */
function say(state, ...lines) {
  // Kept until Telegram has it, so an outage of Telegram loses nothing recent.
  state.outbox = [...(state.outbox ?? []), lines.filter(Boolean).join("\n")].slice(-20);
}

/** Sends what is waiting, oldest first; stops at the first failure and tries again next minute. */
export async function deliver(state, env, fetcher) {
  let chat = env.TELEGRAM_CHAT_ID;
  while (state.outbox?.length) {
    if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) return;
    let status = "no answer";
    const [text] = state.outbox;
    try {
      const response = await fetcher(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
        method: "POST",
        redirect: "manual",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chat,
          text,
          entities: [{ type: "bold", offset: 0, length: text.indexOf("\n") }], // the title
          link_preview_options: { is_disabled: true },
        }),
        signal: AbortSignal.timeout(TIMEOUT),
      });
      status = response.status;
      const moved = status !== 200 && (await response.json()).parameters?.migrate_to_chat_id;
      // Telegram gave the group a new number when it made it a supergroup.
      if (moved < 0 && chat === env.TELEGRAM_CHAT_ID && chat.startsWith("-")) {
        console.error("The Telegram group has a new number: change TELEGRAM_CHAT_ID");
        chat = moved;
        continue;
      }
      await response.body?.cancel().catch(() => {});
    } catch {
      // The error may carry the address, and the address holds the token.
    }
    if (status !== 200) {
      console.error(`Telegram did not take a message: ${status}`);
      return;
    }
    state.outbox.shift();
  }
}
