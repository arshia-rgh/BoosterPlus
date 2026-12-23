import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";

/**
 * A note the surrounding shell shows directly under the page header, e.g.
 * the admin's "Use a larger screen for editing." below 768.
 */
export const PageHeaderNote = createContext<ReactNode>(null);

/**
 * A page may name itself once its data has loaded (R-077: the order record's
 * h1 is the product). The h1 stays in place and only its words change, so
 * nothing moves (R-007).
 */
const PageTitle = createContext<{
  title: string | null;
  set: (title: string | null) => void;
  /**
   * Round 12 (L4): a record shows its own title as the page's h1
   * (useOwnPageHeading), so the page header leaves out its own.
   */
  owned: boolean;
  setOwned: (owned: boolean) => void;
  /** The document title a record names itself with (useDocumentTitle). */
  documentTitle: string | null;
  setDocumentTitle: (title: string | null) => void;
  /** The element under the h1 a page fills (`afterSlot`), once mounted. */
  after: HTMLElement | null;
  setAfter: (element: HTMLElement | null) => void;
  /** The header's action area a page fills (`afterSlot`), once mounted. */
  actions: HTMLElement | null;
  setActions: (element: HTMLElement | null) => void;
} | null>(null);

export function PageTitleProvider({
  note,
  children,
}: {
  /** Shown under the page's title, above the shell's own note. */
  note?: ReactNode;
  children: ReactNode;
}) {
  const shellNote = useContext(PageHeaderNote);
  const [title, set] = useState<string | null>(null);
  const [after, setAfter] = useState<HTMLElement | null>(null);
  const [actions, setActions] = useState<HTMLElement | null>(null);
  const [owned, setOwned] = useState(false);
  const [documentTitle, setDocumentTitle] = useState<string | null>(null);
  return (
    <PageTitle.Provider
      value={{
        title,
        set,
        after,
        setAfter,
        actions,
        setActions,
        owned,
        setOwned,
        documentTitle,
        setDocumentTitle,
      }}
    >
      <PageHeaderNote
        value={
          <>
            {note}
            {shellNote}
          </>
        }
      >
        {children}
      </PageHeaderNote>
    </PageTitle.Provider>
  );
}

/**
 * The slot directly under the page's h1, inside its header (round 8, F4):
 * a record puts its status pill and meta line there with a portal once its
 * data has loaded. Null until the header has mounted, or with no slot.
 */
export function usePageHeaderAfter() {
  return useContext(PageTitle)?.after ?? null;
}

/**
 * The header's action area beside the h1, for actions that need the page's
 * own state (a refresh of its list). Reserved with `afterSlot`, like the
 * slot under the h1.
 */
export function usePageHeaderActions() {
  return useContext(PageTitle)?.actions ?? null;
}

/**
 * Shows `title` as the page's h1 while the caller is mounted. A layout
 * effect (round 11, J5/K3), so the swap never gets a paint of its own: the
 * page is never painted with the content in place and the old title above.
 */
export function usePageTitle(title: string | null) {
  const set = useContext(PageTitle)?.set;
  useLayoutEffect(() => {
    // Null leaves the page's own title alone (a modal form, for one).
    if (!set || title === null) return;
    set(title);
    return () => {
      set(null);
    };
  }, [set, title]);
}

/**
 * Round 12 (L4): while `active`, the caller's own visible title is the
 * page's single h1 and the page header renders no h1 of its own (it used to
 * stay in the page, visually hidden, as a second h1). A layout effect, so no
 * frame shows both or neither.
 */
export function useOwnPageHeading(
  active: boolean,
  heading?: RefObject<HTMLHeadingElement | null>,
) {
  const setOwned = useContext(PageTitle)?.setOwned;
  useLayoutEffect(() => {
    if (!setOwned || !active) return;
    // Route focus may already sit on the page header's h1, which is about
    // to go: hand it to the caller's title so focus never drops to the body.
    if (document.activeElement?.matches(".page-heading h1"))
      heading?.current?.focus({ preventScroll: true });
    setOwned(true);
    return () => {
      setOwned(false);
    };
  }, [setOwned, active, heading]);
}

/**
 * Round 12 (L4): the document title a record names itself with once its data
 * has loaded ("{title} — PLAYORA"). Null leaves the route's own title.
 */
export function useDocumentTitle(title: string | null) {
  const set = useContext(PageTitle)?.setDocumentTitle;
  useLayoutEffect(() => {
    if (!set || title === null) return;
    set(title);
    return () => {
      set(null);
    };
  }, [set, title]);
}

/** `<title>`, preferring a record's own name (useDocumentTitle). */
export function PageDocumentTitle({ fallback }: { fallback: string }) {
  const named = useContext(PageTitle)?.documentTitle;
  return <title>{`${named ?? fallback} — PLAYORA`}</title>;
}

export function PageHeader({
  title,
  eyebrow,
  children,
  before,
  afterSlot = false,
  concealed = false,
}: {
  title: string;
  eyebrow?: string;
  children?: ReactNode;
  /** Above the h1, inside the header: a back link (round 8, F4). */
  before?: ReactNode;
  /** A reserved line under the h1 that the page fills (usePageHeaderAfter). */
  afterSlot?: boolean;
  /**
   * Round 12 (L3): in the accessibility tree but out of the layout from the
   * first paint, for a record page whose record shows its own title.
   */
  concealed?: boolean;
}) {
  const note = useContext(PageHeaderNote);
  const context = useContext(PageTitle);
  const shown = context?.title ?? title;
  // #655: a record that owns the h1 shows the note under its own header.
  if (context?.owned) return null;
  return (
    <>
      <header className="page-heading" data-concealed={concealed || undefined}>
        <div>
          {before && <div className="page-heading-before">{before}</div>}
          {eyebrow && <p className="eyebrow">{eyebrow}</p>}
          <h1 tabIndex={-1}>{shown}</h1>
          {afterSlot && (
            <div className="page-heading-after" ref={context?.setAfter} />
          )}
        </div>
        {(children || afterSlot) && (
          <div className="page-heading-actions" ref={context?.setActions}>
            {children}
          </div>
        )}
      </header>
      {note}
    </>
  );
}

/**
 * The shell's page note (the phone editing notice) for a record whose own
 * title is the h1: placed right after that record's header, so it sits
 * under the title the user sees (#655), as it does on every other page.
 */
export function OwnedHeaderNote() {
  const note = useContext(PageHeaderNote);
  return useContext(PageTitle)?.owned ? note : null;
}

/**
 * Round 12 (L4): a record's own title as the page's single h1 (for records
 * that don't use RecordShell). `className` keeps the record's look; the
 * `record-title` class keeps the h2 type it had before it became the h1.
 * The record must also render <OwnedHeaderNote /> after its header (#655).
 */
export function OwnedPageTitle({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useOwnPageHeading(true, ref);
  return (
    <h1
      ref={ref}
      className={className ? `${className} record-title` : "record-title"}
      tabIndex={-1}
    >
      {children}
    </h1>
  );
}
