// Bounded consumption of conversation SSE streams. The backend ends a stream
// after 8 s (conversations StreamDuration); the proxy idle timeout is 12 s.
// k6 has no EventSource, so a GET with a timeout reads the whole 8 s window.
import { api } from "./http.js";

/**
 * @param {string} path concrete stream path
 * @param {{flow: string, name: string, portal?: "customer"|"admin"|"booster", lastEventId?: string}} opts
 */
export function streamOnce(path, opts) {
  const headers = { Accept: "text/event-stream" };
  if (opts.lastEventId) headers["Last-Event-ID"] = opts.lastEventId;
  return api.get(path, {
    flow: opts.flow,
    step: "conversation.stream",
    name: opts.name,
    portal: opts.portal ?? "customer",
    kind: "stream",
    rw: "read",
    headers,
    timeout: "14s",
    keepBody: true,
  });
}

/**
 * Extract event ids/data lines from an SSE body (small, bounded).
 * @param {string} body
 */
export function parseEvents(body) {
  const events = [];
  for (const block of String(body ?? "").split("\n\n")) {
    const event = { id: "", event: "", data: "" };
    for (const line of block.split("\n")) {
      if (line.startsWith("id:")) event.id = line.slice(3).trim();
      else if (line.startsWith("event:")) event.event = line.slice(6).trim();
      else if (line.startsWith("data:")) event.data += line.slice(5).trim();
    }
    if (event.id || event.data) events.push(event);
  }
  return events;
}
