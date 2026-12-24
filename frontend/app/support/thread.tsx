import { ConnectionStatus, useConnectionWords } from "../ui/connection-notice";
import { useOwnConnectionNotice } from "../ui/connection-notice-store";
import { useI18n } from "../i18n/provider";
import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { RecordReturn } from "../ui/record-return";
import { Icon } from "../ui/icon";
import { OwnedHeaderNote, OwnedPageTitle } from "../ui/page-header";
import { formatDate, useTimeZone } from "../ui/format";
import {
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { Link, useLocation, useParams } from "../portal-router";
import { z } from "../validation";
import { command } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { Action, ErrorNotice } from "../catalog/controls";
import { useResource } from "../orders/resource";
import { conversationsSchema, type Conversation } from "./model";
import { DownloadImage } from "../media/attachment";
import {
  bottomSlop,
  composerAudience,
  kindLabel,
  participantsLabel,
  readingPosition,
  senderIdentity,
  senderLabel,
  viewerStateLabel,
} from "./chat-state";
import { useChat } from "./use-chat";
import Composer from "./composer";
import { ChatFormCard } from "./forms/card";
import { LegacyChatAccess } from "./forms/legacy";
import { CreateChatForm } from "./forms/create";
import { useStaffSlots } from "../portal/staff-slots";
import { Disclosure } from "../ui/primitives/disclosure";
import "./chat.css";
import "./conversation.css";
import { ListPill, type ListTone } from "../ui/list-rows";
import { RelativeTime } from "../ui/local-time";
import { Note } from "../ui/note";
import { motionReduced } from "../ui/reduced-motion";
import { Button } from "../ui/primitives";
import { useRecoverFocus } from "../ui/recover-focus";

/** Board Conversation (card rail) and AdmConversation (plain switcher). */
function ConversationRail({
  current,
  admin,
  active,
  inbox,
}: {
  current: string;
  admin: boolean;
  active: Conversation | null;
  inbox: string;
}) {
  const { t, formatNumber } = useI18n("support");
  const prefix = admin ? "/admin" : "";
  const location = useLocation();
  const origin = z
    .object({ inboxSearch: z.string().max(2048) })
    .safeParse(location.state);
  const resource = useResource(prefix + "/conversations", conversationsSchema);
  const headingID = useId();
  // While stacked above the chat, the rail shows the board's rows (3, staff 4)
  // and always the current conversation, so the chat stays near the top.
  const rows = resource.data?.conversations ?? [];
  const limit = admin ? 4 : 3;
  const at = rows.findIndex((item) => item.id === current);
  const kept = (index: number, id: string) =>
    id === current || index < (at >= limit ? limit - 1 : limit);
  const heading = t("thread.recentConversations", {
    defaultValue: "Recent conversations",
  });
  return (
    // Named by its visible heading, so the spoken name matches the screen.
    <nav className="conv-rail" aria-labelledby={headingID}>
      {admin && (
        <Link
          className="btn conv-rail-inbox"
          data-variant="quiet"
          data-size="sm"
          to={inbox}
        >
          <Icon name="arrow-left" size="sm" directional />
          {t("thread.inbox", { defaultValue: "Inbox" })}
        </Link>
      )}
      <span className="conv-rail-heading" id={headingID}>
        {heading}
      </span>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status" className="conv-rail-heading">
          {t("thread.loadingInbox", { defaultValue: "Loading inbox…" })}
        </p>
      )}
      {rows.map((item, index) => {
        const thread = item.id === current && active ? active : item;
        return (
          <Link
            key={thread.id}
            className="conv-rail-row"
            data-unread={thread.unread ? "" : undefined}
            data-overflow={kept(index, thread.id) ? undefined : ""}
            to={`${prefix}/support/${thread.id}`}
            state={origin.success ? origin.data : null}
            aria-current={current === thread.id ? "page" : undefined}
          >
            <span className="conv-rail-subject">
              <bdi>{thread.subject}</bdi>
            </span>
            <span className="conv-rail-meta">
              {admin && thread.customer_name && (
                <>
                  <bdi>{thread.customer_name}</bdi>
                  {" · "}
                </>
              )}
              <RelativeTime value={thread.updated_at} />
              {/* Customers see the count as in their list; staff rows bold instead. */}
              {!!thread.unread && !admin && (
                <span className="conv-rail-badge" aria-hidden="true">
                  {formatNumber(thread.unread)}
                </span>
              )}
              {!!thread.unread && (
                <span className="sr-only">
                  {", "}
                  {t("support:thread.unreadCount", {
                    defaultValue: "{{countLabel}} unread",
                    countLabel: formatNumber(thread.unread),
                  })}
                </span>
              )}
            </span>
          </Link>
        );
      })}
      {!admin && rows.some((item, index) => !kept(index, item.id)) && (
        <Link className="conv-link conv-rail-all" to={inbox}>
          {t("support:thread.allConversations", {
            defaultValue: "All conversations",
          })}
        </Link>
      )}
    </nav>
  );
}
function ContextLinks({
  thread,
  admin,
  booster,
  refresh,
}: {
  thread: Conversation;
  admin: boolean;
  booster: boolean;
  refresh: () => void;
}) {
  const { t, formatNumber } = useI18n("support");
  const location = useLocation();
  const source = z
    .object({ orderListSearch: z.string().max(2048) })
    .safeParse(location.state);
  const status = viewerStateLabel(
    thread.state,
    admin ? "admin" : booster ? "booster" : "customer",
    t,
  );
  return (
    <>
      <dl className="chat-details-facts">
        <div>
          <dt>{t("thread.chat", { defaultValue: "Chat" })}</dt>
          <dd>{kindLabel(thread.kind, t)}</dd>
        </div>
        {!!status && (
          <div>
            <dt>{t("thread.status", { defaultValue: "Status" })}</dt>
            <dd>{status}</dd>
          </div>
        )}
        <div>
          <dt>{t("thread.unread", { defaultValue: "Unread" })}</dt>
          <dd>{formatNumber(thread.unread)}</dd>
        </div>
      </dl>
      <button className="chat-text-button" onClick={refresh}>
        {t("thread.refreshConversation", {
          defaultValue: "Refresh conversation",
        })}
      </button>
      {thread.submission_id && (
        <Link
          to={(admin ? "/admin/submissions/" : "/sell/") + thread.submission_id}
        >
          {t("thread.viewAccountSubmission", {
            defaultValue: "View account submission",
          })}
        </Link>
      )}
      {(thread.order_id || thread.linked_order_id) && (
        <Link
          state={source.success ? source.data : null}
          to={
            (booster ? "/booster" : admin ? "/admin" : "") +
            "/orders/" +
            (thread.order_id || thread.linked_order_id)
          }
        >
          {t("thread.viewLinkedOrder", { defaultValue: "View linked order" })}
        </Link>
      )}
      {thread.kind === "fulfillment" && (
        <p>
          {thread.booster_shared
            ? t(
                "support:copy.theCurrentlyAssignedBoosterCanReadSharedMessagesAndProofInternalNotesStayRestrictedToAdministrators",
                {
                  defaultValue:
                    "The currently assigned booster can read shared messages and proof. Internal notes stay restricted to administrators.",
                },
              )
            : t(
                "support:copy.boosterSharingIsPausedCustomerAndAdministratorHistoryIsRetained",
                {
                  defaultValue:
                    "Booster sharing is paused. Customer and administrator history is retained.",
                },
              )}
        </p>
      )}
    </>
  );
}
function ThreadSession({
  id,
  admin,
  booster,
  embedded,
  visible,
  readOnScreen,
  shopProof,
}: {
  readOnScreen: boolean;
  shopProof: boolean;
  id: string;
  admin: boolean;
  booster: boolean;
  embedded: boolean;
  visible: boolean;
}) {
  const { t, formatNumber, locale } = useI18n("support");
  const timeZone = useTimeZone();
  const stamp = (date: Date) =>
    formatDate(date, { style: "date-time", timeZone, locale });
  const base =
    (admin ? "/admin" : "") + "/conversations/" + encodeURIComponent(id);
  const identity = useContext(AuthorizedIdentity);
  const user = identity?.session.user?.id ?? "isolated-view";
  const [savedPosition] = useState(() => readingPosition(user, id));
  const room = useRef<HTMLDivElement>(null),
    history = useRef<HTMLDivElement>(null);
  const initial = useRef(false),
    pinned = useRef(true),
    lastTop = useRef(0),
    last = useRef(0),
    marked = useRef(0),
    scrollFrame = useRef(0),
    smoothUntil = useRef(0),
    smoothSettle = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const captureReading = useCallback(() => {
    const box = history.current;
    if (!box || !visible) return;
    const node = [...box.querySelectorAll<HTMLElement>(".message-bubble")].find(
      (item) =>
        item.getBoundingClientRect().bottom >
        box.getBoundingClientRect().top + 4,
    );
    if (!node) return;
    readingPosition(user, id, {
      sequence: Number(node.closest<HTMLElement>(".message")?.dataset.sequence),
      offset:
        box.getBoundingClientRect().top - node.getBoundingClientRect().top,
    });
  }, [id, user, visible]);
  const chat = useChat(base, savedPosition?.sequence, captureReading, visible);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const detailsTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!detailsOpen) return;
    const close = (event: globalThis.KeyboardEvent) => {
      const element = detailsTrigger.current?.closest(".disclosure");
      if (
        event.key === "Escape" &&
        event.target instanceof Node &&
        element?.contains(event.target)
      ) {
        event.preventDefault();
        setDetailsOpen(false);
        detailsTrigger.current?.focus();
      }
    };
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("keydown", close);
    };
  }, [detailsOpen]);
  const anchor = useRef<{
    sequence: string;
    offset: number;
    first: number;
  } | null>(null);
  const [newCount, setNewCount] = useState(0),
    [announcement, setAnnouncement] = useState<LocalizedText>("");
  const refresh = chat.refresh,
    fail = chat.fail;
  const latest = chat.messages.at(-1)?.sequence ?? 0;
  // Beside other cards the messages may be below the fold: not read yet.
  const [seen, setSeen] = useState(
    () => !readOnScreen || typeof IntersectionObserver === "undefined",
  );
  const markRead = useCallback(() => {
    if (
      !visible ||
      !seen ||
      chat.loading ||
      !latest ||
      chat.error ||
      marked.current >= latest ||
      document.visibilityState !== "visible"
    )
      return;
    marked.current = latest;
    void command(base + "/read", { sequence: latest })
      .then(() => {
        void refresh();
      })
      .catch((cause: unknown) => {
        marked.current = 0;
        fail(cause);
      });
  }, [base, latest, chat.error, chat.loading, visible, seen, refresh, fail]);
  const atBottom = useCallback(() => {
    const box = history.current;
    if (!box || !visible) return;
    const remaining = box.scrollHeight - box.scrollTop - box.clientHeight;
    // Scrolling up unpins. A smooth scroll toward new messages, or content
    // growing underneath, must not.
    if (remaining <= bottomSlop) pinned.current = true;
    else if (box.scrollTop < lastTop.current - 1) pinned.current = false;
    lastTop.current = box.scrollTop;
    captureReading();
    if (remaining <= bottomSlop) {
      setNewCount(0);
      markRead();
    }
  }, [captureReading, markRead, visible]);
  const toBottom = useCallback((smooth = false) => {
    const box = history.current;
    if (!box) return;
    // Round 9 (G8): the device or the "Reduce motion" setting.
    const calm = motionReduced();
    if (smooth && !calm) {
      smoothUntil.current = performance.now() + 500;
      // Animations stall in a background page or get cut short; end up there anyway.
      clearTimeout(smoothSettle.current);
      smoothSettle.current = setTimeout(() => {
        const current = history.current;
        if (current && pinned.current) current.scrollTop = current.scrollHeight;
      }, 600);
    }
    // Growth during an arrival retargets the same animation rather than cutting it.
    if (
      !calm &&
      performance.now() < smoothUntil.current &&
      typeof box.scrollTo === "function"
    )
      box.scrollTo({ top: box.scrollHeight, behavior: "smooth" });
    else box.scrollTop = box.scrollHeight;
  }, []);
  const scrolled = useCallback(() => {
    if (scrollFrame.current) return;
    scrollFrame.current = requestAnimationFrame(() => {
      scrollFrame.current = 0;
      atBottom();
    });
  }, [atBottom]);
  useEffect(
    () => () => {
      cancelAnimationFrame(scrollFrame.current);
      clearTimeout(smoothSettle.current);
    },
    [],
  );
  useLayoutEffect(() => {
    // A hidden scroller loses its position, so returning restores it below.
    if (!visible) {
      initial.current = false;
      return;
    }
    const box = history.current;
    if (!chat.thread) {
      initial.current = false;
      last.current = 0;
      marked.current = 0;
      anchor.current = null;
      pinned.current = true;
      return;
    }
    if (!box) return;
    if (!initial.current) {
      initial.current = true;
      const returning = last.current > 0;
      const readingOn = returning && !pinned.current;
      const arrivals = chat.messages.filter(
        (message) => message.sequence > last.current,
      ).length;
      setNewCount((current) => (readingOn ? current + arrivals : 0));
      setAnnouncement(
        readingOn && arrivals
          ? localizedText("support:thread.arrivals", {
              defaultValue: "{{countLabel}} new messages in this conversation.",
              countLabel: arrivals,
            })
          : "",
      );
      const saved = readingPosition(user, id) ?? savedPosition;
      const restored = saved
        ? box.querySelector<HTMLElement>(
            `[data-sequence="${String(saved.sequence)}"] .message-bubble`,
          )
        : null;
      const unread = box.querySelector<HTMLElement>(
        `[data-sequence="${String(chat.firstUnread)}"]`,
      );
      box.scrollTop =
        returning && pinned.current
          ? box.scrollHeight
          : ((restored && saved
              ? box.scrollTop +
                restored.getBoundingClientRect().top -
                box.getBoundingClientRect().top +
                saved.offset
              : undefined) ??
            (unread
              ? box.scrollTop +
                unread.getBoundingClientRect().top -
                box.getBoundingClientRect().top -
                12
              : box.scrollHeight));
      pinned.current =
        box.scrollHeight - box.scrollTop - box.clientHeight <= bottomSlop;
      lastTop.current = box.scrollTop;
    } else if (
      anchor.current &&
      (chat.messages[0]?.sequence ?? 0) < anchor.current.first
    ) {
      const node = box.querySelector<HTMLElement>(
        `[data-sequence="${anchor.current.sequence}"] .message-bubble`,
      );
      if (node)
        box.scrollTop +=
          node.getBoundingClientRect().top -
          box.getBoundingClientRect().top -
          anchor.current.offset;
      anchor.current = null;
    } else if (latest > last.current) {
      const added = chat.messages.filter(
        (message) => message.sequence > last.current,
      ).length;
      if (pinned.current) toBottom(true);
      else setNewCount((current) => current + added);
      setAnnouncement(
        localizedText("support:thread.added", {
          defaultValue: "{{countLabel}} new message in this conversation.",
          defaultValue_other:
            "{{countLabel}} new messages in this conversation.",
          count: added,
          countLabel: added,
        }),
      );
    }
    last.current = latest;
    atBottom();
  }, [
    visible,
    chat.messages,
    chat.thread,
    chat.firstUnread,
    latest,
    id,
    user,
    atBottom,
    toBottom,
    savedPosition,
  ]);
  // Images, form cards and a growing composer all move the end; stay on it.
  const hasMessages = chat.messages.length > 0;
  useEffect(() => {
    const box = history.current;
    if (!box || !visible || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (pinned.current) toBottom();
    });
    observer.observe(box);
    const list = box.querySelector(".message-list");
    if (list) observer.observe(list);
    return () => {
      observer.disconnect();
    };
    // hasMessages: the list may render after the thread; watch it once it does.
  }, [chat.thread?.id, visible, toBottom, hasMessages]);
  useEffect(() => {
    const box = history.current;
    if (!box || !readOnScreen || typeof IntersectionObserver === "undefined")
      return;
    const observer = new IntersectionObserver(
      (entries) => {
        setSeen(entries.at(-1)?.isIntersecting ?? false);
      },
      { threshold: 0.5 },
    );
    observer.observe(box);
    return () => {
      observer.disconnect();
    };
  }, [chat.thread?.id, hasMessages, readOnScreen]);
  // A blip stays silent; a lasting failure says so.
  const troubled = !!chat.error;
  const [showTrouble, setShowTrouble] = useState(false);
  useEffect(() => {
    if (!troubled) return;
    const timer = setTimeout(() => {
      setShowTrouble(true);
    }, 8000);
    return () => {
      clearTimeout(timer);
      setShowTrouble(false);
    };
  }, [troubled]);
  // The one connection notice on this page; its button does both checks (#907).
  const page = useOwnConnectionNotice(visible && !!chat.thread);
  const lost = page && page.phase !== "back" ? page : null;
  const words = useConnectionWords(lost);
  /** The notice's words when its button was pressed; they stay for that try. */
  const [pressed, setPressed] = useState("");
  const kept = chat.attempt.trying ? pressed : "";
  const trying = !!kept || !!lost?.trying;
  function retry() {
    setPressed(connection ? sentence : "");
    lost?.retry();
    chat.reconnect();
  }
  useEffect(() => {
    const visible = () => {
      if (document.visibilityState === "visible") atBottom();
    };
    document.addEventListener("visibilitychange", visible);
    return () => {
      document.removeEventListener("visibilitychange", visible);
    };
  }, [atBottom]);
  useEffect(() => {
    const element = room.current;
    if (!element || !visible) return;
    let frame = 0;
    const measure = () => {
      if (embedded) return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const viewport = window.visualViewport;
        const bottom = viewport
          ? viewport.height + viewport.offsetTop
          : window.innerHeight;
        const clearance =
          Number.parseFloat(
            getComputedStyle(document.body).getPropertyValue(
              "--activity-clearance",
            ),
          ) || 12;
        element.style.setProperty(
          "--chat-height",
          `${String(Math.max(window.innerWidth <= 600 ? Math.min(640, (viewport?.height ?? window.innerHeight) - clearance - 12) : 320, Math.min(900, bottom - element.getBoundingClientRect().top - clearance)))}px`,
        );
      });
    };
    const focus = (event: FocusEvent) => {
      if (
        event.target instanceof HTMLTextAreaElement &&
        typeof window.matchMedia === "function" &&
        window.matchMedia("(max-width: 600px)").matches
      ) {
        const target = embedded ? event.target : element;
        if (typeof target.scrollIntoView === "function")
          target.scrollIntoView({ block: embedded ? "center" : "start" });
        measure();
      }
    };
    element.addEventListener("focusin", focus);
    measure();
    window.addEventListener("resize", measure);
    window.addEventListener("playora:activity-layout", measure);
    window.visualViewport?.addEventListener("resize", measure);
    window.visualViewport?.addEventListener("scroll", measure);
    return () => {
      cancelAnimationFrame(frame);
      element.removeEventListener("focusin", focus);
      window.removeEventListener("resize", measure);
      window.removeEventListener("playora:activity-layout", measure);
      window.visualViewport?.removeEventListener("resize", measure);
      window.visualViewport?.removeEventListener("scroll", measure);
    };
  }, [chat.thread?.id, visible, embedded]);
  function newest() {
    if (history.current)
      history.current.scrollTop = history.current.scrollHeight;
    pinned.current = true;
    setNewCount(0);
    markRead();
  }
  async function earlier() {
    const box = history.current;
    // Older rows must not read as growth to follow, even in a short thread.
    pinned.current = false;
    if (box) {
      const node = [
        ...box.querySelectorAll<HTMLElement>(".message-bubble"),
      ].find(
        (item) =>
          item.getBoundingClientRect().bottom >
          box.getBoundingClientRect().top + 4,
      );
      if (node)
        anchor.current = {
          first: chat.messages[0]?.sequence ?? 0,
          sequence:
            node.closest<HTMLElement>(".message")?.dataset.sequence ?? "",
          offset:
            node.getBoundingClientRect().top - box.getBoundingClientRect().top,
        };
    }
    if (!(await chat.loadEarlier())) {
      anchor.current = null;
      atBottom();
    }
  }
  const location = useLocation();
  const inboxState = z
    .object({ inboxSearch: z.string().max(2048) })
    .safeParse(location.state);
  const inboxSearch = inboxState.success
    ? "?" + new URLSearchParams(inboxState.data.inboxSearch).toString()
    : "";
  const { ThreadControls, mediaReturn, CustomerLink } = useStaffSlots();
  const mediaBack = admin ? (mediaReturn?.(location.state) ?? null) : null;
  // An order list's filters travel to the linked order, as from the Details links.
  const orderListState = z
    .object({ orderListSearch: z.string().max(2048) })
    .safeParse(location.state);
  const orderState = orderListState.success ? orderListState.data : null;
  const viewer = admin ? "admin" : booster ? "booster" : "customer";
  const status = chat.thread
    ? viewerStateLabel(chat.thread.state, viewer, t)
    : "";
  // The rail's "Inbox" is always the inbox, even when "back" is the media directory.
  const inbox = (admin ? "/admin" : "") + "/support" + inboxSearch;
  const back = booster ? "/booster/orders" : (mediaBack ?? inbox);
  const standalone = !booster && !embedded;
  const order = chat.thread
    ? chat.thread.order_id || chat.thread.linked_order_id
    : "";
  const tone = chat.thread
    ? admin
      ? staffPillTone(chat.thread.state)
      : customerPillTone(chat.thread.state)
    : "closed";
  const backLabel = booster
    ? t("support:copy.assignedWork", { defaultValue: "Assigned work" })
    : mediaBack
      ? t("support:copy.mediaDirectory", { defaultValue: "Media directory" })
      : t("support:copy.inbox", { defaultValue: "Inbox" });
  // A staff page closes with its draft, so it says when.
  const sentence =
    kept ||
    (lost?.closesAt
      ? words.lost
      : t("thread.connectionLostYourDraftIsSafe", {
          defaultValue: "Connection lost. Your draft is safe.",
        }));
  const connection = (kept ||
    lost ||
    (troubled && (showTrouble || chat.attempt.failed))) && (
    <Note
      tone="warning"
      action={
        <Button
          variant="secondary"
          data-size="sm"
          busy={trying}
          busyLabel={t("ui:connection.trying", { defaultValue: "Trying…" })}
          onClick={retry}
        >
          {t("thread.reconnect", { defaultValue: "Reconnect" })}
        </Button>
      }
    >
      {sentence}
    </Note>
  );
  // The notice announces itself and any change of its words. A try that fails
  // with the same words says them again, once, after both checks have ended.
  const [tried, setTried] = useState({ during: "", said: "", count: 0 });
  const during = trying ? sentence : "";
  if (
    during !== tried.during ||
    (tried.said && (!connection || tried.said !== sentence))
  )
    setTried(
      !during && connection && tried.during === sentence
        ? { during, said: sentence, count: tried.count + 1 }
        : { ...tried, during, said: "" },
    );
  const announced = (
    <ConnectionStatus words={tried.said || null} tries={tried.count} />
  );
  // Its button goes with the notice: a keyboard stays in the conversation.
  useRecoverFocus(!!connection, () => history.current);
  const history_ = chat.thread && (
    <>
      {/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- This history scroller must receive focus for native Arrow/Page scrolling. */}
      <div className="chat-history-frame">
        <div
          ref={history}
          className="chat-history"
          tabIndex={0}
          role="region"
          aria-label={t("thread.conversationMessages", {
            defaultValue: "Conversation messages",
          })}
          onScroll={scrolled}
        >
          {/* R-080: a quiet button; "Send" stays the conversation's one primary. */}
          {!!chat.earlier && (
            <Button
              className="btn chat-earlier"
              data-size="sm"
              onClick={() => {
                void earlier();
              }}
              variant="text"
              busy={chat.olderBusy}
              busyLabel={t("support:copy.loadingEarlierMessages", {
                defaultValue: "Loading earlier messages…",
              })}
            >
              {t("support:copy.showEarlierMessages", {
                defaultValue: "Show earlier messages",
              })}
            </Button>
          )}
          {chat.catchingUp && (
            <p role="status">
              {t("support:thread.catchingUp", {
                defaultValue: "Catching up with recent messages…",
              })}{" "}
              <Action
                onClick={() => {
                  void refresh();
                }}
              >
                {t("thread.continueUpdating", {
                  defaultValue: "Continue updating",
                })}
              </Action>
            </p>
          )}
          {!chat.messages.length && (
            <div className="chat-empty">
              <strong>
                {t("thread.startTheConversation", {
                  defaultValue: "Start the conversation",
                })}
              </strong>
              <p>
                {t("thread.askYourQuestionBelowRepliesAndShared", {
                  defaultValue:
                    "Ask your question below. Replies and shared files will appear here.",
                })}
              </p>
            </div>
          )}
          <ol className="message-list">
            {chat.messages.map((message, index) => {
              const started =
                !chat.earlier && standalone && !admin ? chat.thread : null;
              const previous = chat.messages[index - 1];
              const date = new Date(message.created_at);
              // Day and time in the viewer's zone (§2.4).
              const day = formatDate(date, {
                style: "date",
                timeZone,
                locale,
              });
              const nextDay =
                !previous ||
                formatDate(previous.created_at, {
                  style: "date",
                  timeZone,
                  locale,
                }) !== day;
              const unreadStart = message.sequence === chat.firstUnread;
              // Proof always keeps its header: its label says who can see it.
              const grouped =
                !nextDay &&
                !unreadStart &&
                message.purpose !== "proof" &&
                senderIdentity(previous) === senderIdentity(message) &&
                previous.visibility === message.visibility &&
                date.getTime() - new Date(previous.created_at).getTime() <
                  300000;
              const internal = message.visibility === "internal";
              const sender = senderLabel(message, t);
              const time = formatDate(date, {
                style: "time",
                timeZone,
                locale,
              });
              return (
                <li
                  key={message.id}
                  data-sequence={message.sequence}
                  className={
                    "message" +
                    (internal ? " internal-note" : "") +
                    (message.mine ? " outgoing-message" : "") +
                    (message.form_id ? " form-message" : "") +
                    (grouped ? " grouped-message" : "")
                  }
                >
                  {/* Board Conversation: the customer page opens with when it
                      began; a first message on a later day still gets its day. */}
                  {started && index === 0 && (
                    <div className="chat-day">
                      <Icon name="shield-check" size="sm" />
                      {t("thread.conversationStarted", {
                        defaultValue: "Conversation started · {{when}}",
                        when: stamp(new Date(started.created_at)),
                      })}
                    </div>
                  )}
                  {nextDay &&
                    !(
                      started &&
                      index === 0 &&
                      formatDate(started.created_at, {
                        style: "date",
                        timeZone,
                        locale,
                      }) === day
                    ) && (
                      <div className="chat-day">
                        {index === 0 && !chat.earlier && !started && (
                          <Icon name="shield-check" size="sm" />
                        )}
                        {day}
                      </div>
                    )}
                  {unreadStart && (
                    <div className="chat-unread-divider">
                      {t("thread.unreadMessages", {
                        defaultValue: "Unread messages",
                      })}
                    </div>
                  )}
                  <article
                    className="message-bubble"
                    title={grouped ? stamp(date) : undefined}
                  >
                    {grouped ? (
                      <>
                        <span className="sr-only">
                          {sender.name}
                          {sender.role ? `, ${sender.role}` : ""}, {time}
                        </span>
                        {internal && (
                          <div className="message-meta">
                            <span className="list-pill" data-tone="action">
                              {t("thread.internalStaffOnly", {
                                defaultValue: "Internal · staff only",
                              })}
                            </span>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="message-meta">
                        {!message.mine && !admin && (
                          <span className="message-avatar" aria-hidden="true">
                            {Array.from(sender.name)[0] ?? ""}
                          </span>
                        )}
                        {/* User-chosen names keep their own direction (card 526). */}
                        <strong dir="auto">{sender.name}</strong>
                        {sender.role && (
                          <span className="message-role">{sender.role}</span>
                        )}
                        {internal && (
                          <span className="list-pill" data-tone="action">
                            {t("thread.internalStaffOnly", {
                              defaultValue: "Internal · staff only",
                            })}
                          </span>
                        )}
                        {message.purpose === "proof" && (
                          <span className="list-pill" data-tone="closed">
                            {internal
                              ? t("support:copy.staffProofInternal", {
                                  defaultValue: "Staff proof · internal",
                                })
                              : t("support:copy.publishedProof", {
                                  defaultValue: "Published proof",
                                })}
                          </span>
                        )}
                        <time
                          dateTime={message.created_at}
                          title={stamp(date)}
                          aria-label={stamp(date)}
                        >
                          {time}
                        </time>
                      </div>
                    )}
                    {message.form_id ? (
                      <ChatFormCard
                        base={base}
                        id={message.form_id}
                        viewer={viewer}
                        revision={chat.thread?.sequence ?? 0}
                        suspended={!visible}
                        changed={() => {
                          void refresh();
                        }}
                      />
                    ) : (
                      <p dir="auto">{message.body}</p>
                    )}
                    {message.attachments?.map((file) => (
                      <DownloadImage key={file} id={file} admin={admin} />
                    ))}
                  </article>
                </li>
              );
            })}
          </ol>
        </div>
        {/* eslint-enable jsx-a11y/no-noninteractive-tabindex */}
        {!!newCount && (
          <button className="chat-new-messages" onClick={newest}>
            {t("support:thread.newMessagesCount", {
              defaultValue: "New messages ({{countLabel}})",
              countLabel: formatNumber(newCount),
            })}{" "}
            ↓
          </button>
        )}
      </div>
      <span className="sr-only" role="status">
        {resolveLocalizedText(announcement, t, locale)}
      </span>
    </>
  );
  const formTool = admin && chat.thread && (
    <div className="chat-form-toolbar" hidden={!visible}>
      <CreateChatForm
        base={base}
        suspended={!visible}
        customer={chat.thread.kind === "submission" ? "seller" : "customer"}
        changed={() => {
          pinned.current = true;
          void refresh();
        }}
      />
    </div>
  );
  const composer = chat.thread && (
    <Composer
      base={base}
      admin={admin}
      audience={composerAudience(chat.thread, chat.messages, viewer, t)}
      showAudience={!standalone}
      tools={standalone ? formTool : undefined}
      proofVisibility={
        admin && shopProof && chat.thread.kind === "order"
          ? "internal"
          : "public"
      }
      proofAllowed={
        ((admin || booster) && chat.thread.kind === "fulfillment") ||
        (admin && shopProof && chat.thread.kind === "order")
      }
      unavailable={!visible}
      fail={fail}
      done={(message) => {
        pinned.current = true;
        chat.add(message);
        void refresh();
      }}
    />
  );
  const access = (
    <section className="chat-access">
      {!embedded && !standalone && (
        <RecordReturn to={back}>
          <Icon name="arrow-left" directional />{" "}
          {booster
            ? t("support:copy.assignedWork", { defaultValue: "Assigned work" })
            : t("support:copy.conversations", {
                defaultValue: "Conversations",
              })}
        </RecordReturn>
      )}
      <ErrorNotice error={chat.error} />
      <p role="status">
        {chat.error
          ? t("support:copy.conversationAccessIsUnavailable", {
              defaultValue: "Conversation access is unavailable.",
            })
          : t("support:copy.loadingConversation", {
              defaultValue: "Loading conversation…",
            })}
      </p>
      {!!chat.error && (
        <Action
          variant="primary"
          onClick={() => {
            void refresh(true);
          }}
        >
          {t("thread.retryConversationAccess", {
            defaultValue: "Retry conversation access",
          })}
        </Action>
      )}
    </section>
  );
  if (standalone)
    return (
      <div className={"conv-page" + (admin ? " conv-staff" : "")}>
        {!admin && (
          <div className="conv-head">
            <nav
              className="conv-crumbs"
              aria-label={t("thread.breadcrumb", {
                defaultValue: "Breadcrumb",
              })}
            >
              <Link to={back}>
                {t("thread.messages", { defaultValue: "Messages" })}
              </Link>
              <span aria-hidden="true">/</span>
              <span aria-current="page">
                {t("thread.conversation", { defaultValue: "Conversation" })}
              </span>
            </nav>
            {chat.thread && (
              // Round 12 (L4): on its own page the subject is the page's h1.
              <OwnedPageTitle className="conv-title">
                <bdi>{chat.thread.subject}</bdi>
              </OwnedPageTitle>
            )}
          </div>
        )}
        {admin && mediaBack && (
          // Staff who came from the media directory go back to its filters.
          <RecordReturn className="conv-media-return" to={mediaBack}>
            <Icon name="arrow-left" directional /> {backLabel}
          </RecordReturn>
        )}
        <OwnedHeaderNote />
        <div className="conv-grid">
          <ConversationRail
            current={id}
            admin={admin}
            active={chat.thread}
            inbox={inbox}
          />
          {!chat.thread ? (
            <div className="conv-card">{access}</div>
          ) : (
            <section
              ref={room}
              className="conv-card chat-room"
              aria-label={admin ? undefined : chat.thread.subject}
              aria-labelledby={admin ? id + "-subject" : undefined}
            >
              {admin ? (
                <div className="conv-card-head">
                  <div className="conv-card-title">
                    <h2 id={id + "-subject"}>
                      <bdi>{chat.thread.subject}</bdi>
                    </h2>
                    <span className="conv-ref">{chat.thread.id}</span>
                  </div>
                  {!!status && <ListPill tone={tone}>{status}</ListPill>}
                </div>
              ) : (
                <div className="conv-card-head">
                  {order ? (
                    <Link
                      className="conv-link"
                      to={"/orders/" + order}
                      state={orderState}
                    >
                      {t("thread.viewLinkedOrder", {
                        defaultValue: "View linked order",
                      })}
                    </Link>
                  ) : chat.thread.submission_id ? (
                    <Link
                      className="conv-link"
                      to={"/sell/" + chat.thread.submission_id}
                    >
                      {t("thread.viewAccountSubmission", {
                        defaultValue: "View account submission",
                      })}
                    </Link>
                  ) : (
                    <span />
                  )}
                  {!!status && <ListPill tone={tone}>{status}</ListPill>}
                </div>
              )}
              {!admin && chat.thread.kind === "fulfillment" && (
                // Privacy: customers are told who else can read this chat.
                <p className="conv-share-note">
                  <Icon name="lock-simple" size="sm" />
                  <span>
                    {chat.thread.booster_shared
                      ? t(
                          "support:copy.theCurrentlyAssignedBoosterCanReadSharedMessagesAndProofInternalNotesStayRestrictedToAdministrators",
                          {
                            defaultValue:
                              "The currently assigned booster can read shared messages and proof. Internal notes stay restricted to administrators.",
                          },
                        )
                      : t(
                          "support:copy.boosterSharingIsPausedCustomerAndAdministratorHistoryIsRetained",
                          {
                            defaultValue:
                              "Booster sharing is paused. Customer and administrator history is retained.",
                          },
                        )}
                  </span>
                </p>
              )}
              {connection}
              {announced}
              {history_}
              <LegacyChatAccess base={base} />
              {composer}
            </section>
          )}
          {admin && chat.thread && (
            <aside
              className="conv-card conv-controls"
              aria-label={t("support:copy.detailsActions", {
                defaultValue: "Details & actions",
              })}
            >
              <h2>
                {t("staffControls.staffControls", {
                  defaultValue: "Staff controls",
                })}
              </h2>
              {ThreadControls && (
                <ThreadControls
                  thread={chat.thread}
                  done={() => {
                    void refresh();
                  }}
                />
              )}
              <hr />
              <div className="conv-links">
                {CustomerLink && !!chat.thread.customer_id && (
                  <CustomerLink
                    id={chat.thread.customer_id}
                    name={chat.thread.customer_name}
                  />
                )}
                {order && (
                  <Link
                    className="conv-link"
                    to={"/admin/orders/" + order}
                    state={orderState}
                  >
                    {t("thread.viewLinkedOrder", {
                      defaultValue: "View linked order",
                    })}
                    <Icon name="arrow-right" size="sm" directional />
                  </Link>
                )}
                {chat.thread.submission_id && (
                  <Link
                    className="conv-link"
                    to={"/admin/submissions/" + chat.thread.submission_id}
                  >
                    {t("thread.viewAccountSubmission", {
                      defaultValue: "View account submission",
                    })}
                  </Link>
                )}
              </div>
            </aside>
          )}
        </div>
      </div>
    );
  return (
    <div
      className={
        "chat-workspace" +
        (booster || embedded ? " booster-chat" : "") +
        (embedded ? " embedded-chat" : "")
      }
    >
      {/* A record around the conversation shows the note under its own title. */}
      {!embedded && <OwnedHeaderNote />}
      {!chat.thread ? (
        access
      ) : (
        <div
          ref={room}
          className="chat-room"
          data-staff-details-open={(admin && detailsOpen) || undefined}
        >
          <header className="chat-room-header">
            {!embedded && (
              <RecordReturn className="chat-back" to={back}>
                <Icon name="arrow-left" directional /> {backLabel}
              </RecordReturn>
            )}
            <div className="chat-title">
              {embedded ? (
                <h2>{chat.thread.subject}</h2>
              ) : (
                <OwnedPageTitle>{chat.thread.subject}</OwnedPageTitle>
              )}
              <span className="chat-participants">
                {participantsLabel(chat.thread, chat.messages, viewer, t)}
              </span>
              {admin && CustomerLink && !!chat.thread.customer_id && (
                <CustomerLink
                  id={chat.thread.customer_id}
                  name={chat.thread.customer_name}
                />
              )}
              {/* DESIGN.md §3.6: a status is a pill. A booster's label is
                  information, never the customer's or staff's turn. */}
              {!!status && (
                <span className="chat-state">
                  <ListPill tone={booster ? "closed" : tone}>{status}</ListPill>
                </span>
              )}
            </div>
            <Disclosure
              className="chat-details"
              summary={
                admin
                  ? t("support:copy.detailsActions", {
                      defaultValue: "Details & actions",
                    })
                  : t("support:copy.details", { defaultValue: "Details" })
              }
              open={detailsOpen}
              onToggle={setDetailsOpen}
              triggerRef={detailsTrigger}
            >
              <div className="chat-details-panel">
                <strong>{chat.thread.subject}</strong>
                <ContextLinks
                  thread={chat.thread}
                  admin={admin}
                  booster={booster}
                  refresh={retry}
                />
                <LegacyChatAccess base={base} />
                {admin && ThreadControls && (
                  <ThreadControls
                    thread={chat.thread}
                    done={() => {
                      void refresh();
                    }}
                  />
                )}
              </div>
            </Disclosure>
          </header>
          {connection}
          {announced}
          {history_}
          {formTool}
          {composer}
        </div>
      )}
    </div>
  );
}

/** Customer pill (board Messages): Open info, Answered jade, Closed neutral. */
function customerPillTone(state: string): ListTone {
  if (state === "resolved") return "closed";
  return state === "waiting" ? "done" : "working";
}
/** Staff pill (board AdmMessages): Needs staff reply amber, else neutral. */
function staffPillTone(state: string): ListTone {
  return state === "open" ? "action" : "closed";
}
export default function Thread({
  admin = false,
  booster = false,
  conversationID,
  embedded = false,
  visible = true,
  readOnScreen = false,
  shopProof = false,
}: {
  admin?: boolean;
  booster?: boolean;
  conversationID?: string;
  embedded?: boolean;
  visible?: boolean;
  /** Mark messages read only once the message box is on screen. */
  readOnScreen?: boolean;
  shopProof?: boolean;
}) {
  const { id: routeID = "" } = useParams();
  const id = conversationID ?? routeID;
  return (
    <ThreadSession
      key={(admin ? "admin:" : "customer:") + id}
      id={id}
      admin={admin}
      booster={booster}
      embedded={embedded}
      visible={visible}
      readOnScreen={readOnScreen}
      shopProof={shopProof}
    />
  );
}
