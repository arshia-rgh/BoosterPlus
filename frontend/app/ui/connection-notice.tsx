import {
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { formatDate } from "../i18n/date";
import { useI18n } from "../i18n/provider";
import {
  DialogOpen,
  endConnectedAgain,
  useConnection,
  useConnectionOwned,
  useOwnConnectionNotice,
  whenReleased,
  type Connection,
} from "./connection-notice-store";
import { useTimeZone } from "./format";
import { Icon } from "./icon";
import { Button } from "./primitives";
import "./connection-notice.css";

const usable = (element: Element | null): element is HTMLElement =>
  element instanceof HTMLElement &&
  element.isConnected &&
  element !== document.body &&
  !element.matches(":disabled") &&
  !element.closest("[hidden], [inert]");

/**
 * "Connection lost" for a page that stays (DESIGN §8.5, #907). It stands under
 * the title of the page, and again under an open dialog's, and stays in view.
 */
export function ConnectionNotice() {
  const { t } = useI18n("ui");
  const connection = useConnection();
  const owned = useConnectionOwned();
  const open = useContext(DialogOpen);
  const dialog = open !== null;
  const shown = (dialog ? !open : owned) ? null : connection;
  useEffect(() => (open ? endConnectedAgain : undefined), [open]);
  const words = useConnectionWords(shown);
  return (
    <>
      <ConnectionStatus
        words={shown && words[shown.phase]}
        tries={shown?.tries}
      />
      {shown && (
        <Notice
          connection={shown}
          words={words}
          dialog={dialog}
          reconnect={t("ui:connection.reconnect", {
            defaultValue: "Reconnect",
          })}
          trying={t("ui:connection.trying", { defaultValue: "Trying…" })}
          dismiss={t("ui:connection.dismiss", { defaultValue: "Dismiss" })}
        />
      )}
    </>
  );
}

/**
 * Says the words to a screen reader: again after each pressed try that fails,
 * so the region is empty for a moment first.
 */
export function ConnectionStatus({
  words,
  tries,
}: {
  words: string | null;
  tries: number | undefined;
}) {
  const next = words && `${String(tries)} ${words}`;
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSaid(next);
    }, 40);
    return () => {
      window.clearTimeout(timer);
    };
  }, [next]);
  return (
    <span className="ui-visually-hidden" role="status">
      {next === said && words}
    </span>
  );
}

/** The words for each state, also for a part with its own notice. */
export function useConnectionWords(
  connection: Connection | null,
): Record<Connection["phase"], string> {
  const { t, locale } = useI18n("ui");
  const timeZone = useTimeZone();
  if (connection?.entry)
    return {
      lost: t("ui:connection.lost", { defaultValue: "Connection lost." }),
      failed: t("ui:connection.stillLost", {
        defaultValue: "Still no connection.",
      }),
      back: t("ui:connection.back", { defaultValue: "Connected again." }),
    };
  const back = t("ui:connection.backPage", {
    defaultValue: "Connected again. Details may have changed.",
  });
  if (!connection?.closesAt)
    return {
      lost: t("ui:connection.lostPage", {
        defaultValue: "Connection lost. This page may be out of date.",
      }),
      failed: t("ui:connection.stillLostPage", {
        defaultValue: "Still no connection. This page may be out of date.",
      }),
      back,
    };
  const time = formatDate(new Date(connection.closesAt), {
    style: "time",
    timeZone,
    locale,
  });
  return {
    lost: t("ui:connection.lostUntil", {
      defaultValue:
        "Connection lost. Reconnect by {{time}}, or this page closes and unsent text is lost.",
      time,
    }),
    failed: t("ui:connection.stillLostUntil", {
      defaultValue:
        "Still no connection. Reconnect by {{time}}, or this page closes and unsent text is lost.",
      time,
    }),
    back,
  };
}

function Notice({
  connection,
  words,
  dialog,
  reconnect,
  trying,
  dismiss,
}: {
  connection: Connection;
  words: Record<Connection["phase"], string>;
  dialog: boolean;
  reconnect: string;
  trying: string;
  dismiss: string;
}) {
  const notice = useRef<HTMLDivElement>(null);
  /** The control in use before the notice's button. */
  const before = useRef<Element | null>(null);
  const { phase, entry } = connection;
  const back = phase === "back";
  // A focused control keeps room for the notice that stays above it.
  useLayoutEffect(() => {
    const element = notice.current;
    const scroller = dialog
      ? element?.closest("dialog")
      : document.documentElement;
    if (!element || !scroller || entry) return;
    const measure = () => {
      scroller.style.setProperty(
        "--connection-room",
        `${String(Math.ceil(element.offsetHeight) + 24)}px`,
      );
    };
    measure();
    const observer =
      typeof ResizeObserver === "undefined"
        ? null
        : new ResizeObserver(measure);
    observer?.observe(element);
    return () => {
      observer?.disconnect();
      scroller.style.removeProperty("--connection-room");
    };
  }, [dialog, entry]);
  const remember = (element: Element | null) => {
    if (usable(element) && !notice.current?.contains(element))
      before.current = element;
  };
  const close = () => {
    const scope = notice.current?.closest("dialog") ?? document;
    whenReleased(() => {
      connection.dismiss();
      if (usable(before.current)) {
        before.current.focus({ preventScroll: true });
        return;
      }
      const title = scope.querySelector<HTMLElement>("h1, h2, h3, h4");
      if (!title) return;
      title.tabIndex = -1;
      title.focus({ preventScroll: true });
    });
  };
  return (
    <div
      ref={notice}
      className="connection-notice"
      data-phase={phase}
      data-in={entry ? "entry" : dialog ? "dialog" : "page"}
    >
      <div className="connection-notice-box">
        {/* Every state's words share one cell, so nothing below moves. */}
        <span className="connection-notice-words">
          {(["lost", "failed", "back"] as const).map((name) => (
            <span
              key={name}
              data-shown={name === phase || undefined}
              aria-hidden={name !== phase || undefined}
            >
              <Icon
                name={name === "back" ? "check" : "warning"}
                className="ui-note-icon"
              />
              {/* eslint-disable-next-line security/detect-object-injection -- name is one of the three literals above. */}
              <span>{words[name]}</span>
            </span>
          ))}
        </span>
        <Button
          variant="secondary"
          data-size="sm"
          busy={connection.trying}
          busyLabel={trying}
          onPointerDown={() => {
            remember(document.activeElement);
          }}
          onFocus={(event) => {
            remember(event.relatedTarget);
          }}
          onClick={back ? close : connection.retry}
        >
          <span className="connection-notice-words">
            <span data-shown={!back || undefined} aria-hidden={back}>
              {reconnect}
            </span>
            <span data-shown={back || undefined} aria-hidden={!back}>
              {dismiss}
            </span>
          </span>
        </Button>
      </div>
    </div>
  );
}

/**
 * The words of a section that says this for the page. A staff page closes with
 * its drafts, so there the closing time stands in their place.
 */
export function OwnConnectionNotice({ children }: { children: ReactNode }) {
  const connection = useOwnConnectionNotice(true);
  const words = useConnectionWords(connection);
  return connection?.closesAt && connection.phase !== "back"
    ? words[connection.phase]
    : children;
}
