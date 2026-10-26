// Read sign-in codes from the isolated environment's Mailpit sink (the same
// approach as production/deploy/staging.py). Mailpit is not SUT traffic: its
// requests are tagged kind:stub and excluded from SUT thresholds. Codes are
// never logged or tagged.
import { sleep } from "k6";
import http from "k6/http";
import { CFG } from "./config.js";
import { RUN } from "./guard.js";
import { emailCode } from "./metrics.js";

/**
 * Poll Mailpit for the newest code sent to `address` after `sinceMs`.
 * @param {string} address
 * @param {number} sinceMs epoch ms when the code was requested
 * @param {number} [timeoutMs]
 * @returns {string|null}
 */
export function waitForCode(address, sinceMs, timeoutMs = 60000) {
  if (RUN.mode !== "isolated" || CFG.mailpit === "") return null;
  const deadline = Date.now() + timeoutMs;
  const query = encodeURIComponent(`to:"${address}"`);
  const tags = { flow: "mailpit", kind: "stub", name: "mailpit" };
  while (Date.now() < deadline) {
    const search = http.get(`${CFG.mailpit}/api/v1/search?query=${query}&limit=5`, {
      responseType: "text",
      tags,
      timeout: "10s",
    });
    if (search.status === 200) {
      let messages = [];
      try {
        messages = JSON.parse(String(search.body)).messages ?? [];
      } catch (_error) {
        messages = [];
      }
      const fresh = messages.find((message) => Date.parse(message.Created) >= sinceMs - 2000);
      if (fresh) {
        const message = http.get(`${CFG.mailpit}/api/v1/message/${encodeURIComponent(fresh.ID)}`, {
          responseType: "text",
          tags,
          timeout: "10s",
        });
        if (message.status === 200) {
          let text = "";
          try {
            text = String(JSON.parse(String(message.body)).Text ?? "");
          } catch (_error) {
            text = "";
          }
          const match = /\b([0-9]{6})\b/u.exec(text);
          if (match) {
            emailCode.add(Date.now() - sinceMs);
            return match[1];
          }
        }
      }
    }
    sleep(0.5);
  }
  return null;
}
