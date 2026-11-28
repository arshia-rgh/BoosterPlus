import { momentFor } from "../scenes/moment-state";
import { momentInput } from "./moment-signals";
import type { OrderMomentKind, OrderMomentRuntime } from "./moment-slot";

/**
 * Storefront-only order moments (interface I-5, BT-08). The storefront root
 * passes this object through OrderMomentContext. Nothing else imports it, so
 * the admin and booster builds, which share the customer order workspace,
 * never contain the played-flag key (check-scene-budget.mjs --boundary
 * rejects "playora.moment." there).
 *
 * The gates are the confirmation moments' own (scenes/moment-state.ts
 * momentFor, threejs-experience-spec §10.2): server-confirmed payment with
 * loaded, settled receipts, the 24-hour window, and for a completed boost
 * refunds and cases read for this revision and both empty (D-3D-4). BT-08
 * narrows them:
 * - the request moment is retired (R-079: no moment region);
 * - "completed" is a boost's own ladder fill, so only custom and package
 *   orders get it (D9). A completed shop or account order gets the plain
 *   status change with a still check mark.
 */

/* ── The played flag, read synchronously ────────────────────────────────
   The order record holds a moment's fill empty while it is pending, so the
   flag has to be known in the render that decides the moment: an
   asynchronous read (crypto.subtle) would show an already played moment
   empty for a frame on every later visit, and the ladder would then grow
   back over --dur-value. The key is the one scenes/moment-state.ts derives
   with crypto.subtle (the first 12 bytes of SHA-256 of "orderId:kind", in
   hex), so a moment played under the old region stays played; the tests
   compare the two. No order id is stored in clear. */

const roundConstants = Uint32Array.from([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1,
  0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786,
  0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147,
  0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b,
  0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a,
  0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);

/**
 * SHA-256 of `bytes` (FIPS 180-4), for the short flag keys only. Every
 * 32-bit word is read and written through a DataView.
 */
export function sha256(bytes: Uint8Array): Uint8Array {
  const length = bytes.length;
  const padded = new Uint8Array((((length + 8) >> 6) + 1) << 6);
  padded.set(bytes);
  const input = new DataView(padded.buffer);
  input.setUint8(length, 0x80);
  input.setUint32(padded.length - 8, Math.floor(length / 0x20000000));
  input.setUint32(padded.length - 4, (length << 3) >>> 0);
  const word = (view: DataView, index: number) => view.getUint32(index * 4);
  const put = (view: DataView, index: number, value: number) => {
    view.setUint32(index * 4, value >>> 0);
  };
  const hash = new DataView(new ArrayBuffer(32));
  [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c,
    0x1f83d9ab, 0x5be0cd19,
  ].forEach((value, index) => {
    put(hash, index, value);
  });
  const words = new DataView(new ArrayBuffer(256));
  const work = new DataView(new ArrayBuffer(32));
  const rotate = (value: number, by: number) =>
    (value >>> by) | (value << (32 - by));
  for (let offset = 0; offset < padded.length; offset += 64) {
    for (let index = 0; index < 16; index += 1)
      put(words, index, input.getUint32(offset + index * 4));
    for (let index = 16; index < 64; index += 1) {
      const early = word(words, index - 15);
      const late = word(words, index - 2);
      const s0 = rotate(early, 7) ^ rotate(early, 18) ^ (early >>> 3);
      const s1 = rotate(late, 17) ^ rotate(late, 19) ^ (late >>> 10);
      put(
        words,
        index,
        word(words, index - 16) + s0 + word(words, index - 7) + s1,
      );
    }
    // The working variables a…h, words 0…7 of `work`.
    for (let index = 0; index < 8; index += 1)
      put(work, index, word(hash, index));
    for (let index = 0; index < 64; index += 1) {
      const [a, b, c, d, e, f, g, h] = [0, 1, 2, 3, 4, 5, 6, 7].map((slot) =>
        word(work, slot),
      ) as [number, number, number, number, number, number, number, number];
      const first =
        h +
        (rotate(e, 6) ^ rotate(e, 11) ^ rotate(e, 25)) +
        ((e & f) ^ (~e & g)) +
        (roundConstants.at(index) ?? 0) +
        word(words, index);
      const second =
        (rotate(a, 2) ^ rotate(a, 13) ^ rotate(a, 22)) +
        ((a & b) ^ (a & c) ^ (b & c));
      [first + second, a, b, c, d + first, e, f, g].forEach((value, slot) => {
        put(work, slot, value);
      });
    }
    for (let index = 0; index < 8; index += 1)
      put(hash, index, word(hash, index) + word(work, index));
  }
  return new Uint8Array(hash.buffer);
}

/** The played-flag key, as scenes/moment-state.ts momentFlagKey derives it. */
export function orderMomentFlagKey(orderId: string, kind: OrderMomentKind) {
  const digest = sha256(new TextEncoder().encode(`${orderId}:${kind}`));
  return (
    "playora.moment." +
    [...digest.slice(0, 12)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("")
  );
}

type FlagStore = Pick<Storage, "getItem" | "setItem">;

function localStore(): FlagStore | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/** The moment kinds BT-08 still plays, by order kind. */
export function orderMomentKind(
  decided: "request" | "payment" | "completed" | undefined,
  orderKind: string,
): OrderMomentKind | null {
  if (decided === "payment") return "payment";
  if (
    decided === "completed" &&
    (orderKind === "custom" || orderKind === "package")
  )
    return "completed";
  return null;
}

/** Builds the runtime over a flag store (tests pass their own). */
export function createOrderMomentRuntime(
  store: () => FlagStore | null = localStore,
): OrderMomentRuntime {
  return {
    decide(detail, events, receipts, boostClear, now) {
      const decision = momentFor(
        momentInput(detail, events, boostClear, receipts),
        now,
      );
      return orderMomentKind(decision?.kind, detail.order.kind);
    },
    // Fail closed: no store (the server render included) or any storage
    // failure counts as played, so a broken store never replays a moment
    // on every visit.
    played(orderId, kind) {
      try {
        const flags = store();
        if (!flags) return true;
        return flags.getItem(orderMomentFlagKey(orderId, kind)) !== null;
      } catch {
        return true;
      }
    },
    // R-078: called only once the moment has been seen for its full
    // duration. A failed write only means it may play again.
    markPlayed(orderId, kind) {
      try {
        store()?.setItem(orderMomentFlagKey(orderId, kind), "1");
      } catch {
        /* The moment may play again on the next view. */
      }
    },
  };
}

export const orderMomentRuntime = createOrderMomentRuntime();
