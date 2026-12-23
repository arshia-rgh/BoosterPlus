/**
 * What staff type to find a person is an email or a name, so it stays out of
 * the address, where history and copied links would keep it (#846). The address
 * holds a random reference and the tab keeps the text, so Back, paging, reload
 * and opening a record work as for any filter. A full account ID is not
 * personal and stays as it is (the wallet's Manage access links by it).
 */
const accountID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const reference = /^typed-[0-9a-f]{8}$/;
/** For a browser that refuses storage: lasts until the page is reloaded. */
const memory = new Map<string, string>();
const prefix = "playora.directory.search.";
const storageKey = (actor: string, value: string) =>
  `${prefix}${actor}.${value}`;
/**
 * Leaves nothing typed behind for whoever uses the tab next: all of it, or all
 * but what the person now signed in typed.
 */
export function forgetSearches(keeper?: string) {
  const goes = (key: string) =>
    key.startsWith(prefix) &&
    !(keeper && key.startsWith(storageKey(keeper, "")));
  for (const key of memory.keys()) if (goes(key)) memory.delete(key);
  try {
    for (const key of Object.keys(sessionStorage))
      if (goes(key)) sessionStorage.removeItem(key);
  } catch {
    /* Storage is optional. */
  }
}

export const personalSearch = (text: string) => !!text && !accountID.test(text);
/** The address value for a typed search. */
export function rememberSearch(actor: string, text: string): string {
  if (!personalSearch(text)) return text;
  const value = "typed-" + crypto.randomUUID().slice(0, 8);
  memory.set(storageKey(actor, value), text);
  try {
    sessionStorage.setItem(storageKey(actor, value), text);
  } catch {
    /* Memory still has it. */
  }
  return value;
}
/** The search behind an address value; null when this tab never had it. */
export function recallSearch(actor: string, value: string): string | null {
  if (!reference.test(value)) return value;
  const key = storageKey(actor, value);
  try {
    return memory.get(key) ?? sessionStorage.getItem(key);
  } catch {
    return memory.get(key) ?? null;
  }
}
/** An old bookmark or a hand-typed address still carries the text itself. */
export const exposedSearch = (value: string) =>
  personalSearch(value) && !reference.test(value);
