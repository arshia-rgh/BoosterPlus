import { useI18n } from "../i18n/provider";
import {
  localizedText,
  resolveLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { RecordReturn } from "../ui/record-return";
import { Icon } from "../ui/icon";
import { OwnedPageTitle } from "../ui/page-header";
import { formatDate, useTimeZone } from "../ui/format";
import {
  useCallback,
  useContext,
  useEffect,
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
import { motionReduced } from "../ui/reduced-motion";

function ConversationRail({
  current,
  admin,
  active,
}: {
  current: string;
  admin: boolean;
  active: Conversation | null;
}) {
  const { t, formatNumber } = useI18n("support");
  const prefix = admin ? "/admin" : "";
  const location = useLocation();
  const origin = z
    .object({ inboxSearch: z.string().max(2048) })
    .safeParse(location.state);
  const inbox =
    prefix +
    "/support" +
    (origin.success
      ? "?" + new URLSearchParams(origin.data.inboxSearch).toString()
      : "");
  const resource = useResource(prefix + "/conversations", conversationsSchema);
  return (
    <aside
      className="chat-rail"
      aria-label={t("thread.conversationSwitcher", {
        defaultValue: "Conversation switcher",
      })}
    >
      <div className="chat-rail-heading">
        <strong>{t("thread.inbox", { defaultValue: "Inbox" })}</strong>
        <Link to={inbox}>
          {t("thread.allConversations", { defaultValue: "All conversations" })}
        </Link>
      </div>
      <ErrorNotice error={resource.error} />
      {resource.loading && (
        <p role="status">
          {t("thread.loadingInbox", { defaultValue: "Loading inbox…" })}
        </p>
      )}
      <nav
        aria-label={t("thread.recentConversations", {
          defaultValue: "Recent conversations",
        })}
      >
        {resource.data?.conversations.map((item) => {
          const thread = item.id === current && active ? active : item;
          return (
            <Link
              key={thread.id}
              to={`${prefix}/support/${thread.id}`}
              state={origin.success ? origin.data : null}
              aria-current={current === thread.id ? "page" : undefined}
            >
              <strong>{thread.subject}</strong>
              <small>
                {viewerStateLabel(
                  thread.state,
                  admin ? "admin" : "customer",
                  t,
                )}
              </small>
              {!!thread.unread && (
                <span className="chat-unread">
                  {t("support:thread.unreadCount", {
                    defaultValue: "{{countLabel}} unread",
                    countLabel: formatNumber(thread.unread),
                  })}
                </span>
              )}
            </Link>
          );
        })}
      </nav>
      <Action variant="secondary" onClick={resource.reload}>
        {t("thread.refreshRecentConversations", {
          defaultValue: "Refresh recent conversations",
        })}
      </Action>
    </aside>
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
  shopProof,
}: {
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
  const markRead = useCallback(() => {
    if (
      !visible ||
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
  }, [base, latest, chat.error, chat.loading, visible, refresh, fail]);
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
  }, [chat.thread?.id, visible, toBottom]);
  // A blip stays silent. A manual refresh that fails says so at once.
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
  function retry() {
    void refresh(true).then((ok) => {
      if (!ok) setShowTrouble(true);
    });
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
  const viewer = admin ? "admin" : booster ? "booster" : "customer";
  const status = chat.thread
    ? viewerStateLabel(chat.thread.state, viewer, t)
    : "";
  const back = booster
    ? "/booster/orders"
    : (mediaBack ?? (admin ? "/admin" : "") + "/support" + inboxSearch);
  return (
    <div
      className={
        "chat-workspace" +
        (booster || embedded ? " booster-chat" : "") +
        (embedded ? " embedded-chat" : "")
      }
    >
      {!booster && !embedded && (
        <ConversationRail current={id} admin={admin} active={chat.thread} />
      )}
      {!chat.thread ? (
        <section className="chat-access">
          {!embedded && (
            <RecordReturn to={back}>
              <Icon name="arrow-left" directional />{" "}
              {booster
                ? t("support:copy.assignedWork", {
                    defaultValue: "Assigned work",
                  })
                : mediaBack
                  ? t("support:copy.mediaDirectory", {
                      defaultValue: "Media directory",
                    })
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
      ) : (
        <div
          ref={room}
          className="chat-room"
          data-staff-details-open={(admin && detailsOpen) || undefined}
        >
          <header className="chat-room-header">
            {!embedded && (
              <RecordReturn className="chat-back" to={back}>
                <Icon name="arrow-left" directional />{" "}
                {booster
                  ? t("support:copy.assignedWork", {
                      defaultValue: "Assigned work",
                    })
                  : mediaBack
                    ? t("support:copy.mediaDirectory", {
                        defaultValue: "Media directory",
                      })
                    : t("support:copy.inbox", { defaultValue: "Inbox" })}
              </RecordReturn>
            )}
            <div className="chat-title">
              {embedded ? (
                <h2>{chat.thread.subject}</h2>
              ) : (
                // Round 12 (L4): on its own page the subject is the page's
                // h1; inside an order record it stays an h2.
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
              {!!status && <span className="chat-state">{status}</span>}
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
          <div className="chat-history-frame">
            {troubled && showTrouble && (
              <div className="chat-connection">
                <span role="status">
                  {t("thread.connectionLostYourDraftIsSafe", {
                    defaultValue: "Connection lost. Your draft is safe.",
                  })}
                </span>
                <button className="chat-text-button" onClick={retry}>
                  {t("thread.tryAgain", { defaultValue: "Try again" })}
                </button>
              </div>
            )}
            {/* eslint-disable jsx-a11y/no-noninteractive-tabindex -- This history scroller must receive focus for native Arrow/Page scrolling. */}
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
              {/* R-080: a quiet centred text button; "Send message" stays
                  the conversation's one primary. */}
              {!!chat.earlier && (
                <button
                  type="button"
                  className="chat-earlier"
                  disabled={chat.olderBusy}
                  onClick={() => {
                    void earlier();
                  }}
                >
                  {chat.olderBusy
                    ? t("support:copy.loadingEarlierMessages", {
                        defaultValue: "Loading earlier messages…",
                      })
                    : t("support:copy.showEarlierMessages", {
                        defaultValue: "Show earlier messages",
                      })}
                </button>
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
                        (grouped ? " grouped-message" : "")
                      }
                    >
                      {nextDay && <div className="chat-day">{day}</div>}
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
                                <span className="message-tag">
                                  {t("thread.internalStaffOnly", {
                                    defaultValue: "Internal · staff only",
                                  })}
                                </span>
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="message-meta">
                            {/* User-chosen names keep their own direction (card 526). */}
                            <strong dir="auto">{sender.name}</strong>
                            {sender.role && (
                              <span className="message-role">
                                {sender.role}
                              </span>
                            )}
                            {internal && (
                              <span className="message-tag">
                                {t("thread.internalStaffOnly", {
                                  defaultValue: "Internal · staff only",
                                })}
                              </span>
                            )}
                            {message.purpose === "proof" && (
                              <span className="message-tag">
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
          {admin && (
            <div className="chat-form-toolbar" hidden={!visible}>
              <CreateChatForm
                base={base}
                suspended={!visible}
                customer={
                  chat.thread.kind === "submission" ? "seller" : "customer"
                }
                changed={() => {
                  pinned.current = true;
                  void refresh();
                }}
              />
            </div>
          )}
          <Composer
            base={base}
            admin={admin}
            audience={composerAudience(chat.thread, chat.messages, viewer, t)}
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
        </div>
      )}
    </div>
  );
}
export default function Thread({
  admin = false,
  booster = false,
  conversationID,
  embedded = false,
  visible = true,
  shopProof = false,
}: {
  admin?: boolean;
  booster?: boolean;
  conversationID?: string;
  embedded?: boolean;
  visible?: boolean;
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
      shopProof={shopProof}
    />
  );
}
