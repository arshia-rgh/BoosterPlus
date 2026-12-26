// Runs in the owner's Cloudflare account, never on the PLAYORA server.
// Runbook: production/OUTSIDE_CHECK.md
import { connect } from "cloudflare:sockets";
import { DurableObject } from "cloudflare:workers";
import { certificateEnd } from "./certificate.mjs";
import { accept, certificates, deliver, judge, probe, signed, TARGETS } from "./check.mjs";

const refused = () => new Response(null, { status: 403 });
const only = (env) => env.CHECK.get(env.CHECK.idFromName("only"));

/** One object holds the state, so every read is current and rounds never overlap. */
export class OutsideCheck extends DurableObject {
  async round() {
    if (this.running) return;
    this.running = true;
    try {
      const { storage } = this.ctx;
      const now = Date.now();
      // Only for the test after setup; see the runbook.
      const targets = this.env.TEST_URL ? [...TARGETS, { name: "test address", host: "test address", url: this.env.TEST_URL, status: 200 }] : TARGETS;
      const results = await Promise.all(
        targets.map(async (target) => ({ name: target.name, host: target.host, reason: await probe(target, now, fetch) })),
      );
      const state = (await storage.get("state")) ?? {};
      judge(state, results, await storage.get("beat"), now);
      // Stored before sending: what is said once is never forgotten, at worst repeated.
      await storage.put("state", state);
      await deliver(state, this.env, fetch);
      await certificates(state, targets, now, (host, via) => certificateEnd(host, via, connect));
      await storage.put("state", state);
    } finally {
      this.running = false;
    }
  }

  async alive(body, signature) {
    if (!(await signed(body, signature, this.env.OUTSIDE_CHECK_KEY))) return null;
    const { storage } = this.ctx;
    // Nothing else runs between this read and the write, so a copy never passes twice.
    const beat = accept(body, await storage.get("beat"), Date.now());
    if (!beat) return null;
    await storage.put("beat", beat);
    return { checked_at: (await storage.get("state"))?.checkedAt ?? 0 };
  }
}

export default {
  async scheduled(_controller, env) {
    await only(env).round();
  },

  async fetch(request, env) {
    const size = Number(request.headers.get("Content-Length"));
    if (request.method !== "POST" || !(size > 0 && size <= 256)) return refused();
    const answer = await only(env).alive(await request.text(), request.headers.get("X-Playora-Signature") ?? "");
    return answer ? Response.json(answer) : refused();
  },
};
