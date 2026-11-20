import { Icon } from "./icon";
import { useI18n } from "../i18n/provider";
import "../catalog/form-rhythm.css";
import type { Location } from "../portal-router";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "../portal-router";
import { readSection, sectionLocation } from "./record-section";

export interface RecordSection {
  id: string;
  label: string;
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
}: {
  id: string;
  title: string;
  workspace: "My account" | "Booster workspace" | "Admin workspace";
  status: ReactNode;
  back: { to: string; label: string; state?: unknown };
  sections: readonly RecordSection[];
  children: (section: string, visible: boolean) => ReactNode;
  headingLevel?: 1 | 2;
  keepMounted?: readonly string[];
  compactReference?: boolean;
  stickyStatus?: string;
  /** Sits between the record heading and its section tabs. */
  banner?: ReactNode;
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
  const { pathname, search, state } = location;
  const selected = readSection(pathname, search);
  const active =
    sections.find((section) => section.id === selected)?.id ??
    sections[0]?.id ??
    "overview";
  const navigate = useNavigate();
  // A section this record does not have (an account order has Delivery, not
  // Progress) is replaced by the one shown, so the address stays honest.
  useEffect(() => {
    if (selected && selected !== active)
      void navigate(sectionLocation(pathname, search, active), {
        replace: true,
        state,
        preventScrollReset: true,
      });
  }, [selected, active, pathname, search, state, navigate]);
  const Heading = headingLevel === 1 ? "h1" : "h2";
  const [visited, setVisited] = useState([active]);
  if (!visited.includes(active)) setVisited([...visited, active]);
  const content = useRef<HTMLDivElement>(null);
  const sectionNavigation = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!stickyStatus) return;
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
        <Link className="context-back" to={back.to} state={back.state}>
          <Icon name="arrow-left" directional /> {back.label}
        </Link>
        <p className="eyebrow">{workspaceLabel}</p>
        <Heading
          tabIndex={-1}
          aria-label={compactReference ? `${title} ${id}` : undefined}
        >
          {title} {compactReference && id.length === 36 ? id.slice(0, 8) : id}
        </Heading>
        <div className="record-status">{status}</div>
      </header>
      {banner}
      <div className={stickyStatus ? "record-sticky-context" : undefined}>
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
