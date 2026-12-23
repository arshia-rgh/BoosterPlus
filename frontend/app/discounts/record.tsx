import {
  localizedText,
  resolveLocalizedText,
  isLocalizedText,
  type LocalizedText,
} from "../i18n/message";
import { createTranslator, type Translator } from "../i18n/runtime";
import { Icon } from "../ui/icon";
import { useI18n } from "../i18n/provider";
import { RecordReturn } from "../ui/record-return";
import { OwnedHeaderNote, OwnedPageTitle } from "../ui/page-header";
import { EditorLock, useEditorLock } from "../ui/editor-lock";
import { useContext, useMemo, useRef, useState, type ReactNode } from "react";
import { APIError, errorMessage, holdPeople } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "../orders/resource";
import {
  Link,
  Navigate,
  useLocation,
  useParams,
  useSearchParams,
} from "../portal-router";
import { Button, Skeleton } from "../ui/primitives";
import { Note } from "../ui/note";
import { CardHead, Pill } from "../admin/staff-page";
import { offLabel } from "../ui/price";
import { pillTone } from "../admin/badge-tone";
import { RecordDraftBoundary } from "../ui/record-drafts";
import {
  changeDiscount,
  dateTime,
  discountError,
  discountSchema,
  effectivePath,
  effectiveSchema,
  emptyForm,
  formFrom,
  isConflict,
  previewDiscount,
  ruleStatus,
  scopeSummary,
  targetFromRef,
  targetKinds,
  type Discount,
  type Form,
  type RuleAction,
  type TargetKind,
} from "./admin-model";
import { Activity } from "./activity";
import { DiscountConfirmation } from "./confirmation";
import { DiscountEditor, type EditorResult } from "./editor";
import "./discounts.css";
import "../admin/catalog-pages.css";

/** Return to the product editor or filtered list that opened this page. */
export function useDiscountBack() {
  const { t, locale } = useI18n("discounts");
  const location = useLocation();
  const state: unknown = location.state;
  if (typeof state === "object" && state !== null) {
    if (
      "discountReturn" in state &&
      typeof state.discountReturn === "string" &&
      state.discountReturn.startsWith("/admin/") &&
      !state.discountReturn.startsWith("//") &&
      state.discountReturn.length < 2048
    )
      return {
        to: state.discountReturn,
        label:
          "label" in state && isLocalizedText(state.label)
            ? resolveLocalizedText(state.label, t, locale)
            : t("record.back", { defaultValue: "Back" }),
      };
    if (
      "discountSearch" in state &&
      typeof state.discountSearch === "string" &&
      state.discountSearch.length < 1024
    )
      return {
        to: `/admin/discounts?${new URLSearchParams(state.discountSearch).toString()}`,
        label: t("record.backToDiscounts", {
          defaultValue: "Back to discounts",
        }),
      };
  }
  return {
    to: "/admin/discounts",
    label: t("record.backToDiscounts", { defaultValue: "Back to discounts" }),
  };
}
function useOwner() {
  return useContext(AuthorizedIdentity)?.session.user?.role === "owner";
}
function leaveCopy(t: Translator) {
  return {
    record: t("record.discountNoun", { defaultValue: "discount" }),
    description: t("record.leaveDescription", {
      defaultValue: "Leaving discards your unsaved discount changes.",
    }),
    pendingDescription: t("record.leavePending", {
      defaultValue:
        "A discount change is still being saved. Stay here to see its result.",
    }),
  };
}
function actionCopy(
  action: RuleAction,
  t: Translator,
): [string, LocalizedText] {
  switch (action) {
    case "activate":
      return [
        t("record.startNow", { defaultValue: "Start now" }),
        localizedText("discounts:record.started", {
          defaultValue: "Discount started.",
        }),
      ];
    case "pause":
      return [
        t("record.pause", { defaultValue: "Pause" }),
        localizedText("discounts:record.paused", {
          defaultValue: "Discount paused.",
        }),
      ];
    case "resume":
      return [
        t("record.resume", { defaultValue: "Resume" }),
        localizedText("discounts:record.resumed", {
          defaultValue: "Discount resumed.",
        }),
      ];
    case "end":
      return [
        t("record.endNow", { defaultValue: "End now" }),
        localizedText("discounts:record.ended", {
          defaultValue: "Discount ended.",
        }),
      ];
    default:
      return [
        t("record.archive", { defaultValue: "Archive" }),
        localizedText("discounts:record.archived", {
          defaultValue: "Discount archived.",
        }),
      ];
  }
}
function available(rule: Discount): RuleAction[] {
  if (rule.status === "active")
    return rule.phase === "live"
      ? ["pause", "end"]
      : rule.phase === "scheduled"
        ? ["activate", "pause"]
        : ["archive"];
  if (rule.status === "paused") return ["resume", "end"];
  if (rule.status === "draft" || rule.status === "ended") return ["archive"];
  return [];
}

function RecordActions({
  rule,
  dirty,
  changed,
  reload,
  children,
}: {
  rule: Discount;
  dirty: boolean;
  children?: ReactNode;
  changed: (rule: Discount, message: LocalizedText) => void;
  reload: () => void;
}) {
  const { t, locale } = useI18n("discounts");
  const [busy, setBusy] = useState<RuleAction | "">("");
  const [error, setError] = useState<unknown>(null);
  const [confirming, setConfirming] = useState(false);
  const lock = useRef(false);
  const row = useRef<HTMLDivElement>(null);
  const location = useLocation();
  async function run(action: RuleAction) {
    if (lock.current) return;
    lock.current = true;
    const release = holdPeople("admin");
    // Verification uses the existing shared dialog, without a stacked modal.
    setConfirming(false);
    setBusy(action);
    setError(null);
    try {
      let hash: string | undefined;
      // Making a rule live binds it to a fresh server preview of exactly this version.
      if (action === "activate" || action === "resume")
        hash = (
          await previewDiscount({
            definition: rule.definition,
            discount_id: rule.id,
            version: rule.version,
          })
        ).preview_hash;
      const next = await changeDiscount(rule.id, action, {
        version: rule.version,
        ...(hash ? { preview_hash: hash } : {}),
      });
      setConfirming(false);
      changed(next, actionCopy(action, t)[1]);
      // The pressed button is replaced by its opposite (Pause by Resume), so
      // focus moves to the group rather than to <body> or onto that opposite
      // action, where a held Enter would undo the change (#637).
      if (row.current?.contains(document.activeElement)) row.current.focus();
    } catch (cause) {
      setError(cause);
    } finally {
      release();
      lock.current = false;
      setBusy("");
    }
  }
  const actions = available(rule);
  const status = ruleStatus(rule, t);
  return (
    <section
      className="ui-card discount-record-actions"
      aria-labelledby="discount-status-actions"
    >
      <CardHead
        id="discount-status-actions"
        title={t("record.discountStatusActions", {
          defaultValue: "Discount status actions",
        })}
      />
      {dirty && actions.length > 0 && (
        <Note tone="warning">
          {t("record.saveOrCancelYourEditsBeforeChanging", {
            defaultValue:
              "Save or cancel your edits before changing the status.",
          })}
        </Note>
      )}
      <div
        ref={row}
        tabIndex={-1}
        className="discount-action-row"
        role="group"
        aria-label={t("record.discountStatusActions", {
          defaultValue: "Discount status actions",
        })}
      >
        <Pill tone={pillTone(status.tone)}>{status.label}</Pill>
        {actions.map((action) =>
          action === "end" ? (
            <Button
              key={action}
              data-action="end"
              variant="destructive"
              // The dialog closes before ending (no stacked verification
              // modal), so this opener shows the ring and keeps focus (#637).
              busy={busy === "end"}
              busyLabel={t("record.ending", { defaultValue: "Ending…" })}
              disabled={dirty || (!!busy && busy !== "end")}
              aria-haspopup="dialog"
              onClick={() => {
                setConfirming(true);
              }}
            >
              {t("record.endNow", { defaultValue: "End now" })}
            </Button>
          ) : (
            <Button
              key={action}
              variant={
                action === "activate" || action === "resume"
                  ? "primary"
                  : "secondary"
              }
              disabled={dirty || (!!busy && busy !== action)}
              busy={busy === action}
              onClick={() => {
                void run(action);
              }}
            >
              {actionCopy(action, t)[0]}
            </Button>
          ),
        )}
        <Link
          className="btn"
          data-variant="quiet"
          to={`/admin/discounts/new?duplicate=${encodeURIComponent(rule.id)}`}
          state={location.state as unknown}
        >
          {t("record.duplicate", { defaultValue: "Duplicate" })}
        </Link>
      </div>
      {children}
      {confirming && (
        <DiscountConfirmation
          title={t("record.endNamed", {
            defaultValue: "End {{name}} now?",
            name: `\u2068${rule.definition.name}\u2069`,
          })}
          busy={busy === "end"}
          close={() => {
            setConfirming(false);
          }}
        >
          <p>
            {t("record.thisDiscountStopsApplyingToNewPurchases", {
              defaultValue:
                "This discount stops applying to new purchases. Other eligible discounts still apply. Orders already placed keep their price.",
            })}
          </p>
          {!!error && (
            <p role="alert" className="discount-inline-error">
              {isConflict(error)
                ? t("record.thisDiscountChangedSinceYouOpenedItClose", {
                    defaultValue:
                      "This discount changed since you opened it. Close this dialog and load the latest version.",
                  })
                : (discountError(error, t) ?? errorMessage(error, t, locale))}
            </p>
          )}
          <div className="discount-action-row">
            <Button
              variant="destructive"
              busy={busy === "end"}
              busyLabel={t("record.ending", { defaultValue: "Ending…" })}
              onClick={() => {
                void run("end");
              }}
            >
              {t("record.endNow", { defaultValue: "End now" })}
            </Button>
            <Button
              variant="secondary"
              disabled={busy === "end"}
              onClick={() => {
                setConfirming(false);
              }}
            >
              {t("record.keepItRunning", { defaultValue: "Keep it running" })}
            </Button>
          </div>
        </DiscountConfirmation>
      )}
      {!!error && !confirming && (
        <div role="alert" className="discount-inline-error">
          <p>
            {isConflict(error)
              ? t("record.thisDiscountChangedSinceYouOpenedItReview", {
                  defaultValue:
                    "This discount changed since you opened it. Review the latest version.",
                })
              : (discountError(error, t) ?? errorMessage(error, t, locale))}
          </p>
          {isConflict(error) && (
            <Button variant="secondary" onClick={reload}>
              {t("record.loadLatest", { defaultValue: "Load latest" })}
            </Button>
          )}
        </div>
      )}
    </section>
  );
}

export function DiscountRecord() {
  const { t, locale, formatNumber } = useI18n("discounts");
  const { id = "" } = useParams();
  const owner = useOwner();
  const back = useDiscountBack();
  const location = useLocation();
  const resource = useResource(
    `/admin/discounts/${encodeURIComponent(id)}`,
    discountSchema,
  );
  const [rule, setRule] = useState<Discount | null>(null);
  // Each completed read (including Load latest) replaces the local copy.
  const [seen, setSeen] = useState<number | undefined>(undefined);
  const [epoch, setEpoch] = useState(0);
  // Kept here: the editor is keyed by version, and the activity card must not
  // vanish and come back after every save (CLS).
  const [asideSeen, setAsideSeen] = useState(false);
  const [dirty, setDirty] = useState(false);
  const locked = useEditorLock();
  const arrived: unknown = location.state;
  const [message, setMessage] = useState<LocalizedText>(
    typeof arrived === "object" &&
      arrived !== null &&
      "discountMessage" in arrived &&
      isLocalizedText(arrived.discountMessage)
      ? arrived.discountMessage
      : "",
  );
  if (resource.data && seen !== resource.requestedAt) {
    setSeen(resource.requestedAt);
    setRule(resource.data);
    setEpoch((value) => value + 1);
  }
  const initial = useMemo(
    () => (rule ? formFrom(rule.definition) : emptyForm()),
    // A new version or an explicit reload resets the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rule?.id, rule?.version, epoch],
  );
  if (!rule) {
    if (resource.error)
      return (
        <section className="discount-panel" role="alert">
          <h2>
            {resource.error instanceof APIError && resource.error.status === 404
              ? t("record.thisDiscountNoLongerExists", {
                  defaultValue: "This discount no longer exists.",
                })
              : t("record.thisDiscountDidnTLoad", {
                  defaultValue: "This discount didn’t load.",
                })}
          </h2>
          <p>
            {discountError(resource.error, t) ??
              errorMessage(resource.error, t, locale)}
          </p>
          <div className="discount-action-row">
            <Button onClick={resource.reload}>
              {t("record.tryAgain", { defaultValue: "Try again" })}
            </Button>
            <RecordReturn
              className="ui-button"
              data-variant="secondary"
              to={back.to}
            >
              {t("record.backToDiscounts", {
                defaultValue: "Back to discounts",
              })}
            </RecordReturn>
          </div>
        </section>
      );
    return (
      <Skeleton
        label={t("record.loadingDiscount", {
          defaultValue: "Loading discount…",
        })}
        lines={5}
      />
    );
  }
  const update = (next: Discount, text: LocalizedText) => {
    setRule(next);
    setMessage(text);
  };
  const activity = (
    <Activity key={`${rule.id}:${String(rule.version)}`} rule={rule} />
  );
  const status = ruleStatus(rule, t);
  const [applies, detail] = scopeSummary(rule.definition, t, locale);
  const note = (
    <p
      role="status"
      className="discount-message"
      data-empty={!message || undefined}
    >
      {resolveLocalizedText(message, t, locale)}
    </p>
  );
  return (
    <RecordDraftBoundary {...leaveCopy(t)}>
      <section
        className="record-shell discount-record"
        aria-label={t("record.namedDiscount", {
          defaultValue: "Discount {{name}}",
          name: `\u2068${rule.definition.name}\u2069`,
        })}
      >
        <header className="record-heading discount-record-heading">
          <div>
            <OwnedPageTitle className="discount-record-title">
              {t("record.namedDiscount", {
                defaultValue: "Discount {{name}}",
                name: `\u2068${rule.definition.name}\u2069`,
              })}
            </OwnedPageTitle>
            <p className="staff-muted">
              {t("record.revisionDetails", {
                defaultValue:
                  "Revision {{version}} · Edited by {{actor}} · {{date}}",
                version: formatNumber(rule.version),
                actor: rule.updated_by_name
                  ? `\u2068${rule.updated_by_name}\u2069`
                  : t("record.staffMember", { defaultValue: "a staff member" }),
                date: dateTime(rule.updated_at, locale),
              })}
            </p>
            {locked && (
              // R-088: a phone hides the status card, so the record keeps its summary.
              <p className="staff-row-buttons discount-record-summary">
                <Pill tone={pillTone(status.tone)}>{status.label}</Pill>
                <span>{offLabel(rule.definition.percent, t, locale)}</span>
                <span>
                  {applies}
                  {detail ? ` · ${detail}` : ""}
                </span>
              </p>
            )}
          </div>
          <RecordReturn className="staff-card-link" to={back.to}>
            <Icon name="arrow-left" size="sm" directional /> {back.label}
          </RecordReturn>
        </header>
        <OwnedHeaderNote />
        <EditorLock>
          <RecordActions
            rule={rule}
            dirty={dirty}
            changed={update}
            reload={resource.reload}
          >
            {!locked && note}
          </RecordActions>
        </EditorLock>
        {locked && note}
        <EditorLock>
          <DiscountEditor
            key={`${rule.id}:${String(rule.version)}:${String(epoch)}`}
            rule={rule}
            initial={initial}
            owner={owner}
            onSaved={({ rule: next, message: text }: EditorResult) => {
              update(next, text);
            }}
            reloadLatest={resource.reload}
            onDirty={setDirty}
            cancelTo={back.to}
            aside={locked ? undefined : activity}
            asideSeen={asideSeen}
            onAsideShown={setAsideSeen}
          />
        </EditorLock>
        {/* R-088: a phone hides the editor, but the history stays readable. */}
        {locked && activity}
      </section>
    </RecordDraftBoundary>
  );
}

function duplicateForm(
  rule: Discount,
  now = Date.now(),
  t: Translator = createTranslator("en", undefined, "discounts"),
): Form {
  const form = formFrom(rule.definition, new Map(), now);
  const future =
    !!rule.definition.ends_at &&
    new Date(rule.definition.ends_at).getTime() > now;
  return {
    ...form,
    name: t("record.copyName", {
      defaultValue: "{{name}} (copy)",
      name: rule.definition.name,
    }).slice(0, 100),
    startMode: "now",
    startsAt: "",
    startedAt: "",
    ...(future ? {} : { endMode: "none", endsAt: "", showEndDate: false }),
  };
}

function NewEditor({ initial }: { initial: Form }) {
  const { t } = useI18n("discounts");
  const owner = useOwner();
  const back = useDiscountBack();
  const location = useLocation();
  const arrived: unknown = location.state;
  const [created, setCreated] = useState<EditorResult | null>(null);
  const baseline = useMemo(() => emptyForm(), []);
  // Unmounting the leave guard before navigating lets the saved rule open.
  if (created)
    return (
      <Navigate
        replace
        to={`/admin/discounts/${encodeURIComponent(created.rule.id)}`}
        state={{
          ...(typeof arrived === "object" && arrived !== null ? arrived : {}),
          discountMessage: created.message,
        }}
      />
    );
  return (
    <RecordDraftBoundary {...leaveCopy(t)}>
      <div className="discount-new">
        {/* The breadcrumb already leads back to Discounts; a separate link
            only when the editor was opened from another page. */}
        {!back.to.startsWith("/admin/discounts") && (
          <Link className="context-back" to={back.to}>
            <Icon name="arrow-left" directional /> {back.label}
          </Link>
        )}
        <EditorLock>
          <DiscountEditor
            initial={initial}
            baseline={baseline}
            owner={owner}
            onSaved={setCreated}
            cancelTo={back.to}
          />
        </EditorLock>
      </div>
    </RecordDraftBoundary>
  );
}
function DuplicateLoader({ id }: { id: string }) {
  const { t } = useI18n("discounts");
  const resource = useResource(
    `/admin/discounts/${encodeURIComponent(id)}`,
    discountSchema,
  );
  const [initialTranslator] = useState(() => t);
  const initial = useMemo(
    () =>
      resource.data
        ? duplicateForm(resource.data, undefined, initialTranslator)
        : null,
    [resource.data, initialTranslator],
  );
  if (resource.error)
    return (
      <section className="discount-panel" role="alert">
        <p>
          {t("record.theDiscountToDuplicateDidnTLoad", {
            defaultValue: "The discount to duplicate didn’t load.",
          })}
        </p>
        <Button onClick={resource.reload}>
          {t("record.tryAgain", { defaultValue: "Try again" })}
        </Button>
      </section>
    );
  if (!initial)
    return (
      <Skeleton
        label={t("record.loadingDiscount", {
          defaultValue: "Loading discount…",
        })}
        lines={4}
      />
    );
  return <NewEditor initial={initial} />;
}
function ItemLoader({ kind, itemRef }: { kind: TargetKind; itemRef: string }) {
  const { t } = useI18n("discounts");
  const target = targetFromRef(kind, itemRef);
  const resource = useResource(effectivePath(kind, itemRef), effectiveSchema);
  const initial = useMemo<Form | null>(() => {
    if (!target) return emptyForm();
    if (!resource.data && !resource.error) return null;
    return {
      ...emptyForm(),
      scope: "items",
      itemKind: kind,
      items: [
        {
          target,
          title: resource.data?.target.title ?? `${kind} ${itemRef}`,
        },
      ],
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resource.data, resource.error, kind, itemRef]);
  if (!initial)
    return (
      <Skeleton
        label={t("record.loadingItem", { defaultValue: "Loading item…" })}
        lines={4}
      />
    );
  return <NewEditor initial={initial} />;
}
export function NewDiscount() {
  const [params] = useSearchParams();
  const duplicate = params.get("duplicate");
  const kind = params.get("kind");
  const ref = params.get("ref");
  if (duplicate) return <DuplicateLoader id={duplicate} />;
  if (kind && ref && (targetKinds as readonly string[]).includes(kind))
    return <ItemLoader kind={kind as TargetKind} itemRef={ref} />;
  return <NewEditor initial={emptyForm()} />;
}
