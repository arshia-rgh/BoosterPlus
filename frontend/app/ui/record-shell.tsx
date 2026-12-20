import { Icon } from "./icon";
import { useI18n } from "../i18n/provider";
import { RecordReturn } from "./record-return";
import "../catalog/form-rhythm.css";
import type { Location } from "../portal-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "../portal-router";
import {
  OwnedHeaderNote,
  useDocumentTitle,
  useOwnPageHeading,
} from "./page-header";
import { readSection, sectionLocation } from "./record-section";

export interface RecordSection {
  id: string;
  label: string;
  /** A count after the label (card #566: unread messages). */
  badge?: ReactNode;
}

/** Local navigation keeps record identity mounted. Callers own drafts and resource access. */
export function RecordShell({
  id,
  title,
  workspace,
  status,
  back,
  sections,
  children,
  headingLevel = 1,
  keepMounted = [],
  compactReference = false,
  stickyStatus,
  banner,
  bare = false,
  kicker = true,
  heading,
  pending = false,
  aliases,
}: {
  id: string;
  title: string;
  /**
   * Round 11 (K3): the visible heading text when the record has a better
   * name than "{title} {ref}" (an order's product title). The region keeps
   * "{title} {id}" as its name, and the caller shows the reference nearby.
   */
  heading?: string | undefined;
  workspace: "My account" | "Booster workspace" | "Admin workspace";
  status: ReactNode;
  /** Omitted where the breadcrumb or the sidebar already leads back. */
  back?: { to: string; label: string; state?: unknown } | undefined;
  sections: readonly RecordSection[];
  children: (section: string, visible: boolean) => ReactNode;
  headingLevel?: 1 | 2;
  keepMounted?: readonly string[];
  compactReference?: boolean;
  stickyStatus?: string;
  /** Sits between the record heading and its section tabs. */
  banner?: ReactNode;
  /**
   * The page's own h1 names the record (R-077, customer order), so the
   * shell shows no eyebrow or heading of its own, only the status line.
   */
  bare?: boolean;
  /**
   * R-092: a staff record leaves out the workspace kicker; its breadcrumb
   * already says where it is.
   */
  kicker?: boolean;
  /**
   * Mounted but not shown yet (behind its caller's skeleton): the page
   * header keeps its h1 until the record shows (round 12, L4).
   */
  pending?: boolean;
  /**
   * A section this record names differently: a customer order has either
   * Progress or Delivery, so a link to the other one shows this record's.
   */
  aliases?: Readonly<Record<string, string>>;
}) {
  const { t } = useI18n("ui");
  const workspaceLabel =
    workspace === "My account"
      ? t("ui:errorPage.myAccount", { defaultValue: "My account" })
      : workspace === "Admin workspace"
        ? t("ui:errorPage.adminWorkspace", { defaultValue: "Admin workspace" })
        : t("ui:errorPage.boosterWorkspace", {
            defaultValue: "Booster workspace",
          });
  const location: Location<unknown> = useLocation();
  const { pathname, search, hash, state } = location;
  const asked = readSection(pathname, search);
  const selected =
    (asked && new Map(Object.entries(aliases ?? {})).get(asked)) ?? asked;
  const active =
    sections.find((section) => section.id === selected)?.id ??
    sections[0]?.id ??
    "overview";
  const navigate = useNavigate();
  // A section this record does not have (an account order has Delivery, not
  // Progress) is replaced by the one shown, so the address stays honest.
  // Round 38: the hash stays (#purchase-review on an aliased section).
  useEffect(() => {
    if (asked && asked !== active)
      void navigate(
        { ...sectionLocation(pathname, search, active), hash },
        { replace: true, state, preventScrollReset: true },
      );
  }, [asked, active, pathname, search, hash, state, navigate]);
  const Heading = headingLevel === 1 ? "h1" : "h2";
  // Round 12 (L4): a record's visible title is the page's single h1. The
  // page header's own h1 is then left out (it used to stay as a hidden
  // second h1), and the document is named after the record when it has a
  // better name than the route's ("{heading} — PLAYORA").
  const owns = !bare && headingLevel === 1 && !pending;
  const titleRef = useRef<HTMLHeadingElement>(null);
  useOwnPageHeading(owns, titleRef);
  useDocumentTitle(owns && heading ? heading : null);
  const [visited, setVisited] = useState([active]);
  if (!visited.includes(active)) setVisited([...visited, active]);
  const content = useRef<HTMLDivElement>(null);
  const sectionNavigation = useRef<HTMLElement>(null);
  // DESIGN §6.5: the current tab is scrolled into view on load in every
  // record, sticky or not.
  useEffect(() => {
    const navigation = sectionNavigation.current;
    const selectedLink =
      navigation?.querySelector<HTMLElement>("[aria-current]");
    if (!navigation || !selectedLink) return;
    let mounted = true;
    const center = () => {
      if (!mounted) return;
      const frame = navigation.getBoundingClientRect();
      const link = selectedLink.getBoundingClientRect();
      navigation.scrollLeft +=
        link.left - frame.left - (frame.width - link.width) / 2;
    };
    center();
    if ("fonts" in document) void document.fonts.ready.then(center);
    const observer =
      typeof ResizeObserver === "undefined"
        ? undefined
        : new ResizeObserver(center);
    observer?.observe(navigation);
    // Earlier links can move the active link without changing its own width.
    for (const link of navigation.children) observer?.observe(link);
    // A locale switch can reverse layout without changing the active section.
    const directionObserver = new MutationObserver(center);
    directionObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["dir"],
    });
    return () => {
      mounted = false;
      observer?.disconnect();
      directionObserver.disconnect();
    };
  }, [active, stickyStatus]);
  const previous = useRef(active);
  useEffect(() => {
    if (previous.current !== active) {
      previous.current = active;
      content.current?.focus({ preventScroll: true });
      const heading = content.current?.querySelector<HTMLElement>(
        "[data-record-section]:not([hidden]) h2, [data-record-section]:not([hidden]) h3",
      );
      if (heading && typeof heading.scrollIntoView === "function")
        heading.scrollIntoView({ block: "nearest" });
    }
  }, [active]);
  return (
    <section className="record-shell" aria-label={`${title} ${id}`}>
      <header className="record-heading">
        {back && (
          <RecordReturn
            className="context-back"
            to={back.to}
            state={back.state}
          >
            <Icon name="arrow-left" directional /> {back.label}
          </RecordReturn>
        )}
        {!bare && (
          <>
            {kicker && <p className="eyebrow">{workspaceLabel}</p>}
            {heading ? (
              <Heading ref={titleRef} className="record-title" tabIndex={-1}>
                {heading}
              </Heading>
            ) : (
              <Heading
                ref={titleRef}
                className="record-title"
                tabIndex={-1}
                aria-label={compactReference ? `${title} ${id}` : undefined}
              >
                {title}{" "}
                {compactReference && id.length === 36 ? id.slice(0, 8) : id}
              </Heading>
            )}
          </>
        )}
        <div className="record-status">{status}</div>
      </header>
      {owns && <OwnedHeaderNote />}
      {banner}
      {/* An empty stickyStatus keeps the tabs sticky with no repeated
          status line under them (R-092). */}
      <div
        className={
          stickyStatus !== undefined ? "record-sticky-context" : undefined
        }
      >
        {stickyStatus && (
          <p className="record-context-line">
            <strong>
              {workspaceLabel} · {title} {id.slice(0, 8)}
            </strong>
            <span>{stickyStatus}</span>
          </p>
        )}
        <nav
          ref={sectionNavigation}
          className="record-sections"
          aria-label={t("ui:recordShell.sections", {
            defaultValue: "{{title}} sections",
            title,
          })}
          // Round 12 (L6): a tab reached by keyboard in a scrolling row is
          // brought fully into view (the row's scroll-padding leaves room
          // for its ring), not left half off the edge until the next Tab.
          onFocus={(event) => {
            const tab = event.target;
            if (
              tab !== event.currentTarget &&
              typeof tab.scrollIntoView === "function" &&
              event.currentTarget.scrollWidth > event.currentTarget.clientWidth
            )
              tab.scrollIntoView({ block: "nearest", inline: "nearest" });
          }}
        >
          {sections.map((section) => {
            return (
              <Link
                key={section.id}
                to={sectionLocation(pathname, search, section.id)}
                state={state}
                preventScrollReset
                aria-current={active === section.id ? "page" : undefined}
              >
                {section.label}
                {section.badge && <> {section.badge}</>}
              </Link>
            );
          })}
        </nav>
      </div>
      <div ref={content} tabIndex={-1} className="record-content">
        {sections.map((section) => {
          const visible = section.id === active;
          if (
            !visible &&
            !(keepMounted.includes(section.id) && visited.includes(section.id))
          )
            return null;
          return (
            <div
              key={section.id}
              hidden={!visible}
              data-record-section={section.id}
            >
              {children(section.id, visible)}
            </div>
          );
        })}
      </div>
    </section>
  );
}
