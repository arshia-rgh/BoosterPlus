// Realistic pacing. Log-normal think times between min and max seconds,
// scaled by LT_THINK (0 disables think time for diagnostics only).
import { sleep } from "k6";
import { CFG } from "./config.js";

function gaussian() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/**
 * Log-normal sample whose ~5th..95th percentile range is [min, max].
 * @param {number} minS
 * @param {number} maxS
 */
export function thinkSeconds(minS, maxS) {
  if (maxS <= minS) return minS;
  const mu = (Math.log(minS) + Math.log(maxS)) / 2;
  const sigma = (Math.log(maxS) - Math.log(minS)) / 3.29;
  return Math.min(maxS * 1.5, Math.max(minS * 0.5, Math.exp(mu + sigma * gaussian())));
}

/** @param {number} minS @param {number} maxS */
export function think(minS, maxS) {
  if (CFG.think <= 0) return;
  sleep(thinkSeconds(Math.max(0.05, minS), Math.max(0.05, maxS)) * CFG.think);
}

/** Typing time for a message of `chars` characters (~4–7 chars/s). */
export function typing(chars) {
  if (CFG.think <= 0) return;
  sleep(Math.min(20, chars / (4 + Math.random() * 3)) * CFG.think);
}
