import { useI18n } from "../i18n/provider";
import {
  activePortal,
  sessionEventMatches,
  streamURL,
} from "../identity/portal";
import { useCallback, useEffect, useRef, useState } from "react";
import { APIError, get } from "../identity/api";
import { whenReleased } from "../ui/connection-notice-store";
import { conversationSchema, messagesSchema, type Conversation } from "./model";
import { denied, mergeMessages, type Message } from "./chat-state";

function sameThread(a: Conversation | null, b: Conversation) {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** What the person's own "Reconnect" is doing; the newest read decides it. */
const noTry = { trying: false, failed: false };

export function useChat(
  base: string,
  start?: number,
  beforeFailure?: () => void,
  enabled = true,
) {
  const { t } = useI18n("support");
  const translator = useRef(t);
  useEffect(() => {
    translator.current = t;
  }, [t]);
  const portal = activePortal();
  const [thread, setThread] = useState<Conversation | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [live, setLive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(noTry);
  const [earlier, setEarlier] = useState(0);
  const [olderBusy, setOlderBusy] = useState(false);
  const [catchingUp, setCatchingUp] = useState(false);
  const [firstUnread, setFirstUnread] = useState(0);
  const alive = useRef(false),
    generation = useRef(0),
    cursor = useRef<number | null>(null);
  const work = useRef(false),
    again = useRef(false);
  const revision = useRef(0),
    requests = useRef(0),
    known = useRef(false);
  const invalidate = useCallback(() => {
    generation.current++;
  }, []);
  const fail = useCallback(
    (cause: unknown) => {
      // A pending scroll frame may lose to this response; keep the true position.
      if (!denied(cause)) beforeFailure?.();
      setError(cause);
      setLive(false);
      // Only lost access removes anything. Temporary failures keep it all on screen.
      if (denied(cause)) {
        generation.current++;
        cursor.current = null;
        known.current = false;
        setThread(null);
        setMessages([]);
        setEarlier(0);
        setAttempt(noTry);
      }
    },
    [beforeFailure],
  );
  /** Resolves false only when this request failed. */
  const refresh = useCallback(
    async (force = false) => {
      if (!alive.current || !enabled) return true;
      if (work.current && !force) {
        again.current = true;
        return true;
      }
      if (force) generation.current++;
      work.current = true;
      const token = generation.current,
        request = ++requests.current;
      const latestRequest = () => alive.current && request === requests.current;
      const current = () => alive.current && token === generation.current;
      try {
        const detail = await get(base, conversationSchema, portal);
        if (!current()) return true;
        const initial = cursor.current === null;
        // Incoming messages need not be contiguous: our own sends are not unread.
        // Older servers omit the additive cursor during a rolling deployment.
        const firstIncoming = detail.unread
          ? (detail.first_unread_sequence ??
            detail.sequence - detail.unread + 1)
          : 0;
        const marker = Math.max(0, (start ?? firstIncoming) - 1);
        let after = cursor.current ?? marker;
        let page = await get(
          base +
            (initial && !detail.unread && start === undefined
              ? "/messages?before=0"
              : `/messages?after=${String(after)}`),
          messagesSchema,
          portal,
        );
        if (!current()) return true;
        if (initial) {
          setFirstUnread(firstIncoming);
          setEarlier(
            page.messages[0]?.sequence && page.messages[0].sequence > 1
              ? page.messages[0].sequence
              : 0,
          );
        }
        let batch = page.messages;
        // The endpoint bounds each page. Limit one refresh, then continue on the next hint/poll.
        for (
          let count = 0;
          count < 9 &&
          page.next &&
          !(initial && !detail.unread && start === undefined);
          count++
        ) {
          after = page.messages.at(-1)?.sequence ?? after;
          page = await get(
            base + `/messages?after=${String(after)}`,
            messagesSchema,
            portal,
          );
          if (!current()) return true;
          batch = mergeMessages(batch, page.messages);
        }
        cursor.current =
          batch.at(-1)?.sequence ?? cursor.current ?? detail.sequence;
        revision.current = detail.version;
        setMessages((current) =>
          initial ? batch : mergeMessages(current, batch),
        );
        setCatchingUp(cursor.current < page.latest);
        // Most polls change nothing; keeping identity means no render follows.
        known.current = true;
        setThread((old) => (sameThread(old, detail) ? old : detail));
        setError(null);
        // As the page's own notice: not while a key or pointer is down, and
        // not for a try that this press has just begun.
        whenReleased(() => {
          if (current()) setAttempt(noTry);
        });
        return true;
      } catch (cause) {
        if (current()) {
          fail(cause);
          whenReleased(() => {
            if (current())
              setAttempt((old) =>
                old.trying ? { trying: false, failed: true } : old,
              );
          });
        }
        return false;
      } finally {
        if (latestRequest()) {
          work.current = false;
          setLoading(false);
        }
      }
    },
    [base, fail, start, portal, enabled],
  );
  useEffect(() => {
    if (!enabled) return;
    alive.current = true;
    work.current = false;
    again.current = false;
    // Attach recovery listeners before the cancellable initial refresh.
    const initial = setTimeout(() => {
      setOlderBusy(false);
      // Loading means "nothing to show yet"; a background refresh never hides a thread.
      if (!known.current) setLoading(true);
      void refresh();
    }, 0);
    let source: EventSource | null = null;
    let disconnect: ReturnType<typeof setTimeout> | undefined;
    if (typeof EventSource !== "undefined") {
      source = new EventSource(streamURL(base, revision.current, portal));
      source.onopen = () => {
        clearTimeout(disconnect);
        setLive(true);
        void refresh();
      };
      source.onerror = () => {
        // Short server stream renewals should not repeatedly announce an outage.
        clearTimeout(disconnect);
        disconnect = setTimeout(() => {
          setLive(false);
        }, 5000);
        void refresh();
      };
      source.addEventListener("change", () => {
        void refresh();
      });
    }
    const sessionChanged = (event: Event) => {
      if (!sessionEventMatches(event, portal)) return;
      source?.close();
      alive.current = false;
      generation.current++;
      cursor.current = null;
      known.current = false;
      setThread(null);
      setMessages([]);
      setLive(false);
      const error = new APIError(
        translator.current(
          "support:copy.yourSessionChangedSignInAgainToReopenThisConversation",
          {
            defaultValue:
              "Your session changed. Sign in again to reopen this conversation.",
          },
        ),
      );
      error.status = 401;
      fail(error);
    };
    window.addEventListener("boosterplus:session-changed", sessionChanged);
    const retry = () => {
      void refresh(true);
    };
    const visible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("online", retry);
    document.addEventListener("visibilitychange", visible);
    const poll = setInterval(visible, 10000);
    // A hint received during an in-flight request must not be lost.
    const pending = setInterval(() => {
      if (again.current && !work.current) {
        again.current = false;
        void refresh();
      }
    }, 250);
    return () => {
      alive.current = false;
      invalidate();
      clearTimeout(initial);
      source?.close();
      window.removeEventListener("boosterplus:session-changed", sessionChanged);
      clearTimeout(disconnect);
      clearInterval(poll);
      clearInterval(pending);
      window.removeEventListener("online", retry);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [base, refresh, invalidate, portal, fail, enabled]);
  // One quick retry per outage, so a single failed poll clears before anyone sees it.
  const troubled = !!error && !denied(error);
  useEffect(() => {
    if (!troubled || !enabled) return;
    const timer = setTimeout(() => {
      void refresh();
    }, 3000);
    return () => {
      clearTimeout(timer);
    };
  }, [troubled, enabled, refresh]);
  const reconnect = useCallback(() => {
    setAttempt({ trying: true, failed: false });
    void refresh(true);
  }, [refresh]);
  /** Shows the server's copy of a message just sent, ahead of the next poll. */
  const add = useCallback((message: Message) => {
    setMessages((current) => mergeMessages(current, [message]));
  }, []);
  async function loadEarlier() {
    if (!enabled || !alive.current || !earlier || olderBusy) return false;
    const token = generation.current;
    const current = () => alive.current && token === generation.current;
    setOlderBusy(true);
    try {
      const page = await get(
        base + `/messages?before=${String(earlier)}`,
        messagesSchema,
        portal,
      );
      if (!current()) return false;
      setMessages((current) => mergeMessages(page.messages, current));
      setEarlier(page.next);
      return true;
    } catch (cause) {
      if (current()) fail(cause);
      return false;
    } finally {
      if (current()) setOlderBusy(false);
    }
  }
  return {
    thread,
    messages,
    error,
    live,
    loading,
    earlier,
    olderBusy,
    catchingUp,
    firstUnread,
    refresh,
    attempt,
    reconnect,
    loadEarlier,
    fail,
    add,
  };
}
