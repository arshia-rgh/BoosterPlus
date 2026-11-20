import { useI18n } from "../../i18n/provider";
import {
  useId,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import "./disclosure.css";
import { Icon } from "../icon";

type RootAttributes = Omit<
  HTMLAttributes<HTMLDivElement>,
  "children" | "className" | "onToggle"
> & { [data: `data-${string}`]: string | number | boolean | undefined };

/**
 * Disclosure (DESIGN §6.5): a real button with aria-expanded controlling a
 * region. Replaces raw <details>. Never hide terms the user consents to.
 *
 * Uncontrolled by default (`defaultOpen`); pass `open` to control it. `onToggle`
 * reports every change either way, like the native toggle event did.
 * Interactive controls never go in `summary` (it renders inside the trigger
 * button); put them in `actions`, which sits beside the trigger.
 */
export function Disclosure({
  summary,
  children,
  defaultOpen = false,
  open: controlled,
  onToggle,
  headingLevel,
  className,
  triggerClassName,
  panelClassName,
  triggerRef,
  actions,
  locked = false,
  lockedReason: suppliedLockedReason,
  ...root
}: {
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  /** Controlled open state. Leave undefined for an uncontrolled disclosure. */
  open?: boolean;
  onToggle?: (open: boolean) => void;
  /** Wrap the trigger in a heading when the disclosure titles a section (FAQ). */
  headingLevel?: 2 | 3 | 4;
  className?: string;
  triggerClassName?: string;
  panelClassName?: string;
  triggerRef?: Ref<HTMLButtonElement>;
  /** Controls shown beside the trigger, outside the button. */
  actions?: ReactNode;
  /**
   * Held open because what it holds must stay visible (an error, an upload in
   * progress, a chosen value). The trigger reports itself unavailable and
   * drops its caret instead of ignoring clicks.
   */
  locked?: boolean;
  /** Spoken with a locked trigger, so "dimmed" comes with a reason. */
  lockedReason?: string;
} & RootAttributes) {
  const { t } = useI18n("ui");
  const lockedReason =
    suppliedLockedReason ??
    t("ui:disclosure.keptOpen", {
      defaultValue: "Kept open while it shows something you need.",
    });
  const [own, setOwn] = useState(defaultOpen);
  const open = locked || (controlled ?? own);
  const id = useId();
  const trigger = (
    <button
      ref={triggerRef}
      type="button"
      className={
        triggerClassName
          ? `disclosure-trigger ${triggerClassName}`
          : "disclosure-trigger"
      }
      aria-expanded={open}
      aria-controls={`${id}-panel`}
      aria-disabled={locked || undefined}
      aria-describedby={locked ? `${id}-locked` : undefined}
      id={`${id}-trigger`}
      onClick={() => {
        if (locked) return;
        const next = !open;
        if (controlled === undefined) setOwn(next);
        onToggle?.(next);
      }}
    >
      <span className="disclosure-summary">{summary}</span>
      {!locked && <Icon name="caret-down" />}
    </button>
  );
  const Heading =
    headingLevel === 2
      ? "h2"
      : headingLevel === 3
        ? "h3"
        : headingLevel === 4
          ? "h4"
          : null;
  const head = Heading ? (
    <Heading className="disclosure-heading">{trigger}</Heading>
  ) : (
    trigger
  );
  return (
    <div
      {...root}
      className={className ? `disclosure ${className}` : "disclosure"}
      data-open={open ? "" : undefined}
    >
      {locked && (
        <span className="sr-only" id={`${id}-locked`}>
          {lockedReason}
        </span>
      )}
      {actions ? (
        <div className="disclosure-head">
          {head}
          <div className="disclosure-actions">{actions}</div>
        </div>
      ) : (
        head
      )}
      <div
        className={
          panelClassName
            ? `disclosure-panel ${panelClassName}`
            : "disclosure-panel"
        }
        id={`${id}-panel`}
        role="region"
        aria-labelledby={`${id}-trigger`}
        hidden={!open}
      >
        {children}
      </div>
    </div>
  );
}
