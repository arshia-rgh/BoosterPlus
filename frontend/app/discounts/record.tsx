import { RecordReturn } from "../ui/record-return";
import { OwnedPageTitle } from "../ui/page-header";
import { EditorLock } from "../admin/editor-lock";
import { useContext, useMemo, useRef, useState } from "react";
import { APIError, errorMessage } from "../identity/api";
import { AuthorizedIdentity } from "../identity/frame";
import { useResource } from "../orders/resource";
import {
  Link,
  Navigate,
  useLocation,
  useParams,
  useSearchParams,
} from "../portal-router";
import { OfferTag, offLabel } from "../ui/price";
import { Button, Skeleton, StatusBadge } from "../ui/primitives";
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

/** Return to the product editor or filtered list that opened this page. */
export function useDiscountBack() {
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
          "label" in state && typeof state.label === "string"
            ? state.label
            : "Back",
      };
    if (
      "discountSearch" in state &&
      typeof state.discountSearch === "string" &&
      state.discountSearch.length < 1024
    )
      return {
        to: `/admin/discounts?${new URLSearchParams(state.discountSearch).toString()}`,
        label: "Discounts",
      };
  }
  return { to: "/admin/discounts", label: "Discounts" };
}
function useOwner() {
  return useContext(AuthorizedIdentity)?.session.user?.role === "owner";
}
const leaveCopy = {
  record: "discount",
  description: "Leaving discards your unsaved discount changes.",
  pendingDescription:
    "A discount change is still being saved. Stay here to see its result.",
};

function actionCopy(action: RuleAction): [string, string] {
  switch (action) {
    case "activate":
      return ["Start now", "Discount started."];
    case "pause":
      return ["Pause", "Discount paused."];
    case "resume":
      return ["Resume", "Discount resumed."];
    case "end":
      return ["End now", "Discount ended."];
    default:
      return ["Archive", "Discount archived."];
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
}: {
  rule: Discount;
  dirty: boolean;
  changed: (rule: Discount, message: string) => void;
  reload: () => void;
}) {
  const [busy, setBusy] = useState<RuleAction | "">("");
  const [error, setError] = useState<unknown>(null);
  const [confirming, setConfirming] = useState(false);
  const lock = useRef(false);
  const location = useLocation();
  async function run(action: RuleAction) {
    if (lock.current) return;
    lock.current = true;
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
      changed(next, actionCopy(action)[1]);
    } catch (cause) {
      setError(cause);
    } finally {
      lock.current = false;
      setBusy("");
    }
  }
  const actions = available(rule);
  return (
    <div className="discount-record-actions">
      <div
        className="discount-action-row"
        role="group"
        aria-label="Discount status actions"
      >
        {actions.map((action) =>
          action === "end" ? (
            <Button
              key={action}
              data-action="end"
              variant="secondary"
              disabled={dirty || !!busy}
              aria-haspopup="dialog"
              onClick={() => {
                setConfirming(true);
              }}
            >
              End now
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
              busyLabel={
                action === "activate" || action === "resume"
                  ? "Checking prices…"
                  : "Please wait…"
              }
              onClick={() => {
                void run(action);
              }}
            >
              {actionCopy(action)[0]}
            </Button>
          ),
        )}
        <Link
          className="ui-button"
          data-variant="secondary"
          to={`/admin/discounts/new?duplicate=${encodeURIComponent(rule.id)}`}
          state={location.state as unknown}
        >
          Duplicate
        </Link>
      </div>
      {dirty && actions.length > 0 && (
        <p className="discount-hint">
          Save or cancel your edits before changing the status.
        </p>
      )}
      {confirming && (
        <DiscountConfirmation
          title={`End ${rule.definition.name} now?`}
          busy={busy === "end"}
          close={() => {
            setConfirming(false);
          }}
        >
          <p>
            This discount stops applying to new purchases. Other eligible
            discounts still apply. Orders already placed keep their price.
          </p>
          {!!error && (
            <p role="alert" className="discount-inline-error">
              {isConflict(error)
                ? "This discount changed since you opened it. Close this dialog and load the latest version."
                : (discountError(error) ?? errorMessage(error))}
            </p>
          )}
          <div className="discount-action-row">
            <Button
              variant="destructive"
              busy={busy === "end"}
              busyLabel="Ending…"
              onClick={() => {
                void run("end");
              }}
            >
              End now
            </Button>
            <Button
              variant="secondary"
              disabled={busy === "end"}
              onClick={() => {
                setConfirming(false);
              }}
            >
              Keep it running
            </Button>
          </div>
        </DiscountConfirmation>
      )}
      {!!error && !confirming && (
        <div role="alert" className="discount-inline-error">
          <p>
            {isConflict(error)
              ? "This discount changed since you opened it. Review the latest version."
              : (discountError(error) ?? errorMessage(error))}
          </p>
          {isConflict(error) && (
            <Button variant="secondary" onClick={reload}>
              Load latest
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export function DiscountRecord() {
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
  const [dirty, setDirty] = useState(false);
  const arrived: unknown = location.state;
  const [message, setMessage] = useState(
    typeof arrived === "object" &&
      arrived !== null &&
      "discountMessage" in arrived &&
      typeof arrived.discountMessage === "string"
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
              ? "This discount no longer exists."
              : "This discount didn’t load."}
          </h2>
          <p>{discountError(resource.error) ?? errorMessage(resource.error)}</p>
          <div className="discount-action-row">
            <Button onClick={resource.reload}>Try again</Button>
            <RecordReturn
              className="ui-button"
              data-variant="secondary"
              to={back.to}
            >
              Back to discounts
            </RecordReturn>
          </div>
        </section>
      );
    return <Skeleton label="Loading discount…" lines={5} />;
  }
  const status = ruleStatus(rule);
  const [applies, detail] = scopeSummary(rule.definition);
  const update = (next: Discount, text: string) => {
    setRule(next);
    setMessage(text);
  };
  return (
    <RecordDraftBoundary {...leaveCopy}>
      <section
        className="record-shell discount-record"
        aria-label={`Discount ${rule.definition.name}`}
      >
        <header className="record-heading discount-record-heading">
          <RecordReturn className="context-back" to={back.to}>
            ← {back.label}
          </RecordReturn>
          <p className="eyebrow">Discount</p>
          <OwnedPageTitle className="discount-record-title">
            {rule.definition.name}
          </OwnedPageTitle>
          <div className="discount-badges">
            <StatusBadge tone={status.tone}>{status.label}</StatusBadge>
            <OfferTag>{offLabel(rule.definition.percent)}</OfferTag>
            <span>
              {applies}
              {detail ? ` · ${detail}` : ""}
            </span>
          </div>
          <p className="discount-hint">
            Revision {rule.version} · Edited by{" "}
            {rule.updated_by_name || "a staff member"} ·{" "}
            {dateTime(rule.updated_at)}
          </p>
          <EditorLock>
            <RecordActions
              rule={rule}
              dirty={dirty}
              changed={update}
              reload={resource.reload}
            />
          </EditorLock>
        </header>
        <p
          role="status"
          className="discount-message"
          data-empty={!message || undefined}
        >
          {message}
        </p>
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
          />
        </EditorLock>
        <Activity key={`${rule.id}:${String(rule.version)}`} rule={rule} />
      </section>
    </RecordDraftBoundary>
  );
}

function duplicateForm(rule: Discount, now = Date.now()): Form {
  const form = formFrom(rule.definition, new Map(), now);
  const future =
    !!rule.definition.ends_at &&
    new Date(rule.definition.ends_at).getTime() > now;
  return {
    ...form,
    name: `${rule.definition.name} (copy)`.slice(0, 100),
    startMode: "now",
    startsAt: "",
    startedAt: "",
    ...(future ? {} : { endMode: "none", endsAt: "", showEndDate: false }),
  };
}

function NewEditor({ initial }: { initial: Form }) {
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
    <RecordDraftBoundary {...leaveCopy}>
      <div className="discount-new">
        {/* The breadcrumb already leads back to Discounts; a separate link
            only when the editor was opened from another page. */}
        {!back.to.startsWith("/admin/discounts") && (
          <Link className="context-back" to={back.to}>
            ← {back.label}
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
  const resource = useResource(
    `/admin/discounts/${encodeURIComponent(id)}`,
    discountSchema,
  );
  const initial = useMemo(
    () => (resource.data ? duplicateForm(resource.data) : null),
    [resource.data],
  );
  if (resource.error)
    return (
      <section className="discount-panel" role="alert">
        <p>The discount to duplicate didn’t load.</p>
        <Button onClick={resource.reload}>Try again</Button>
      </section>
    );
  if (!initial) return <Skeleton label="Loading discount…" lines={4} />;
  return <NewEditor initial={initial} />;
}
function ItemLoader({ kind, itemRef }: { kind: TargetKind; itemRef: string }) {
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
  if (!initial) return <Skeleton label="Loading item…" lines={4} />;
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
