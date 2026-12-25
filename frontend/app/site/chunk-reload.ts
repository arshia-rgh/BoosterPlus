// A tab left open across a release asks for hashed chunks that are gone.
// React Router reloads by itself when a route file fails; this covers the
// React.lazy parts inside routes (card #442): one silent reload per failure,
// never while something is being sent or typed text would be lost.

const KEY = "playora.chunkReload";
let inFlight = 0;
const edited = new WeakSet<EventTarget>();

/** Marks work that sends something (a payment, a message, an upload). */
export function sending<T>(work: Promise<T>): Promise<T> {
  inFlight++;
  return work.finally(() => {
    inFlight--;
  });
}

const textEntry = (el: EventTarget | null): el is HTMLElement =>
  el instanceof HTMLTextAreaElement ||
  (el instanceof HTMLInputElement &&
    !["checkbox", "radio", "file", "range", "color", "hidden"].includes(
      el.type,
    )) ||
  (el instanceof HTMLElement && el.isContentEditable);

function typedText(doc: Document) {
  for (const el of doc.querySelectorAll("input, textarea, [contenteditable]"))
    if (
      edited.has(el) &&
      textEntry(el) &&
      ("value" in el ? String(el.value) : el.textContent).trim()
    )
      return true;
  return false;
}

type RouterState = {
  state: {
    navigation: { state: string };
    fetchers: Map<string, { state: string }>;
  };
};

function busy(win: Window) {
  if (inFlight > 0) return true;
  const router = (win as Window & { __reactRouterDataRouter?: RouterState })
    .__reactRouterDataRouter;
  if (!router) return false;
  return (
    router.state.navigation.state === "submitting" ||
    [...router.state.fetchers.values()].some((f) => f.state === "submitting")
  );
}

/** True when this failure may reload the page, and remembers that it did. */
export function claimReload(win: Window, failure: string) {
  // Offline, a reload only swaps the app's offline page for the browser's.
  if (!win.navigator.onLine || busy(win) || typedText(win.document))
    return false;
  try {
    // The build version keeps Safari's URL-less message apart per release.
    const version = (
      win as Window & { __reactRouterManifest?: { version?: string } }
    ).__reactRouterManifest?.version;
    const key = [version, win.location.pathname, failure].join("|");
    const seen: unknown = JSON.parse(win.sessionStorage.getItem(KEY) ?? "[]");
    const list = Array.isArray(seen) ? seen.map(String) : [];
    if (list.includes(key)) return false;
    win.sessionStorage.setItem(KEY, JSON.stringify([...list, key].slice(-20)));
    return true;
  } catch {
    // No storage, no loop guard: keep today's error page.
    return false;
  }
}

let installed = false;
export function installChunkReload(win: Window = window) {
  if (installed) return;
  installed = true;
  win.document.addEventListener(
    "input",
    (event) => {
      if (textEntry(event.target)) edited.add(event.target);
    },
    true,
  );
  win.addEventListener("vite:preloadError", (event) => {
    const payload = (event as Event & { payload?: unknown }).payload;
    const failure =
      payload instanceof Error ? payload.message : String(payload);
    // The error still reaches the route error page if the reload is refused
    // (a "leave site?" prompt) or not allowed here.
    if (claimReload(win, failure)) win.location.reload();
  });
}
