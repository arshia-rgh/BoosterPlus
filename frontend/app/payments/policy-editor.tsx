import { useEditorLock } from "../admin/editor-lock";
import { Disclosure } from "../ui/primitives/disclosure";
import "./policy-editor.css";
import {
  FieldValidation,
  useFormValidation,
  type FieldIssue,
} from "../ui/form-validation";
import { policyIssues } from "./policy-validation";
import { useEffect, useRef, useState } from "react";
import { useBlocker } from "../portal-router";
import { useHasRecordDraftBoundary, useRecordDraft } from "../ui/record-drafts";
import PolicyPreview from "./policy-preview";
import {
  Action,
  Check,
  ErrorNotice,
  Issues,
  NumberInput,
  Text,
} from "../catalog/controls";
import { APIError, post } from "../identity/api";
import {
  settingsSchema,
  remedyLabels,
  remedyText,
  emptyRemedies,
  type Settings,
  type Policy,
} from "./model";
function PolicyLeaveGuard({ dirty, busy }: { dirty: boolean; busy: boolean }) {
  const leavePanel = useRef<HTMLElement>(null);
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      (dirty || busy) && currentLocation.pathname !== nextLocation.pathname,
  );
  useEffect(() => {
    if (!dirty && !busy) return;
    const prevent = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener("beforeunload", prevent);
    return () => {
      window.removeEventListener("beforeunload", prevent);
    };
  }, [dirty, busy]);
  useEffect(() => {
    if (blocker.state === "blocked") {
      leavePanel.current?.focus();
      leavePanel.current?.scrollIntoView({ block: "center" });
    }
  }, [blocker.state]);
  return (
    <>
      {blocker.state === "blocked" && (
        <section
          ref={leavePanel}
          tabIndex={-1}
          role="alert"
          aria-label="Unsaved payment policy"
        >
          <h2>Keep your policy draft?</h2>
          <p>
            Leaving finance discards unsaved policy edits. Finance workspace
            sections preserve them.
          </p>
          <div className="catalog-actions">
            <Action
              onClick={() => {
                blocker.reset();
              }}
            >
              Stay with policy draft
            </Action>
            <Action
              disabled={busy}
              onClick={() => {
                blocker.proceed();
              }}
            >
              Discard policy draft and leave
            </Action>
          </div>
        </section>
      )}
    </>
  );
}

export default function PaymentPolicyEditor({
  settings,
  done,
  unavailable = false,
  active = true,
}: {
  settings: Settings;
  done: () => void;
  unavailable?: boolean;
  active?: boolean;
}) {
  // Below 768 the policy is for reading (DESIGN §7.4).
  const locked = useEditorLock();
  const [saved, setSaved] = useState(settings);
  const [data, updateData] = useState(settings.draft);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [preview, setPreview] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [notice, setNotice] = useState("");
  const [issues, setIssues] = useState<FieldIssue[]>([]);
  const validation = useFormValidation(
    issues,
    (name) => {
      setIssues((old) => old.filter((issue) => issue.path !== name));
    },
    undefined,
    active && !busy,
  );
  const lock = useRef(false);
  const previewPanel = useRef<HTMLElement>(null);
  const dirty = JSON.stringify(data) !== JSON.stringify(saved.draft);
  const stale = settings.version > saved.version;
  const hasDraftBoundary = useHasRecordDraftBoundary();
  useRecordDraft(dirty, busy);
  useEffect(() => {
    if (preview) previewPanel.current?.focus();
  }, [preview]);
  function reset(current: Settings) {
    setSaved(current);
    updateData(current.draft);
    setPreview(false);
    setReviewed(false);
    setError(null);
    setIssues([]);
  }
  if (stale && !dirty && !busy) reset(settings);
  function setData(value: Policy) {
    updateData(value);
    setPreview(false);
    setReviewed(false);
    setNotice("");
  }
  const remedies = data.remedies ?? emptyRemedies;
  const invalidPaths = new Set(policyIssues(data).map((issue) => issue.path));
  const summary = (label: string, paths: readonly string[]) => {
    const matches = (path: string) =>
      paths.some((prefix) => path === prefix || path.startsWith(prefix + "."));
    const incomplete = [...invalidPaths].filter(matches).length;
    const errors = issues.filter((issue) => matches(issue.path)).length;
    return (
      <>
        <span>{label}</span>
        <small>
          {incomplete ? `${String(incomplete)} need review` : "Complete"}
          {errors > 0 &&
            ` · ${String(errors)} ${errors === 1 ? "error" : "errors"}`}
        </small>
      </>
    );
  };
  async function save(action: "save" | "publish") {
    if (
      lock.current ||
      unavailable ||
      stale ||
      (action === "publish" && (dirty || !preview || !reviewed))
    )
      return;
    const invalid = policyIssues(data);
    setIssues(invalid);
    if (invalid.length) return;
    lock.current = true;
    setBusy(true);
    setError(null);
    setNotice("");
    try {
      const result = await post(
        "/admin/finance/policy",
        { version: saved.version, action, data },
        settingsSchema,
      );
      reset(result);
      setNotice(
        action === "publish"
          ? "Payment policy published. Existing agreements keep their accepted terms."
          : "Policy draft saved. Preview and review this saved revision before publishing.",
      );
      done();
    } catch (cause) {
      setError(cause);
      if (cause instanceof APIError) setIssues(cause.issues);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  return (
    <FieldValidation value={validation}>
      {!hasDraftBoundary && <PolicyLeaveGuard dirty={dirty} busy={busy} />}
      <section hidden={!active} className="catalog-section">
        <h2>Payment policy</h2>
        <p>
          Publishing preserves previous agreements. Enter the reviewed policy
          text. Recent authenticator or email verification are required.
        </p>
        <p>
          Merchant configuration:{" "}
          {settings.configured ? "configured" : "pending"} · Checkout:{" "}
          {settings.enabled ? "enabled" : "disabled"}
          {" · Automatic provider transfers: "}
          {settings.outgoing_enabled === undefined
            ? "status unavailable"
            : settings.outgoing_enabled
              ? "enabled"
              : "disabled"}
        </p>
        <p>
          Saved revision {saved.version} ·{" "}
          {dirty ? "Unsaved changes" : "Draft saved"}
        </p>
        {saved.published && <p>Published agreement: {saved.published.id}</p>}
        {stale && dirty && (
          <section role="alert">
            <h3>A newer policy revision is available</h3>
            <p>
              Your draft is preserved. Review the current revision before
              replacing your local edits.
            </p>
            <Disclosure summary="Compare with current saved policy">
              <PolicyPreview policy={settings.draft} />
            </Disclosure>
            <Action
              onClick={() => {
                reset(settings);
              }}
            >
              Discard local changes and use current policy
            </Action>
          </section>
        )}
        <ErrorNotice error={error} hideIssues />
        <Issues issues={issues} />
        {!!error && (
          <Action disabled={busy} onClick={done}>
            Check current policy revision
          </Action>
        )}
        {notice && <p role="status">{notice}</p>}
        <fieldset
          data-editor-region
          disabled={busy || stale || unavailable || locked}
        >
          <legend>Edit saved revision {saved.version}</legend>
          <div
            className="catalog-actions policy-editor-actions"
            aria-label="Payment policy actions"
          >
            <Action disabled={!dirty} onClick={() => void save("save")}>
              Save policy draft
            </Action>
            <Action
              variant="secondary"
              disabled={dirty}
              onClick={() => {
                setPreview(true);
              }}
            >
              Preview saved payment policy
            </Action>
          </div>
          <div className="policy-editor-groups">
            <Disclosure
              className="policy-editor-group"
              summary={summary("Payment wording", ["label", "text"])}
            >
              <Text
                name="label"
                label="Policy title"
                value={data.label}
                change={(label) => {
                  setData({ ...data, label });
                }}
              />
              <Text
                name="text"
                label="Customer payment policy"
                multiline
                value={data.text}
                change={(text) => {
                  setData({ ...data, text });
                }}
              />
            </Disclosure>
            <Disclosure
              className="policy-editor-group"
              summary={
                <>
                  {summary(
                    "Service remedies",
                    remedyLabels.map(([key]) => `remedies.${key}`),
                  )}
                </>
              }
            >
              <p>
                Enter approved terms. Blank fields cannot be published. These
                terms are saved with each checkout.
              </p>
              {remedyLabels.map(([key, label]) => (
                <Disclosure
                  className="policy-remedy"
                  key={key}
                  summary={<>{summary(label, [`remedies.${key}`])}</>}
                >
                  <Text
                    name={`remedies.${key}`}
                    label={label}
                    multiline
                    value={remedyText(remedies, key)}
                    change={(value) => {
                      setData({
                        ...data,
                        remedies: { ...remedies, [key]: value },
                      });
                    }}
                  />
                </Disclosure>
              ))}
            </Disclosure>
            <Disclosure
              className="policy-editor-group"
              summary={summary("Review windows and checkout", [
                "remedies.dispute_hours",
                "remedies.appeal_hours",
                "remedies.max_appeals",
                "window_minutes",
                "currencies",
                "method",
                "fee_mode",
                "rate_mode",
                "routes",
              ])}
            >
              {(
                [
                  ["dispute_hours", "Dispute window in hours (1–8760)"],
                  ["appeal_hours", "Appeal window in hours (0–720)"],
                  ["max_appeals", "Maximum appeals (0–3)"],
                ] as const
              ).map(([key, label]) => (
                <NumberInput
                  key={key}
                  name={`remedies.${key}`}
                  label={label}
                  value={
                    key === "dispute_hours"
                      ? remedies.dispute_hours
                      : key === "appeal_hours"
                        ? remedies.appeal_hours
                        : remedies.max_appeals
                  }
                  change={(value) => {
                    setData({
                      ...data,
                      remedies: { ...remedies, [key]: value },
                    });
                  }}
                />
              ))}
              <Check
                name="method"
                label="Use these terms for wallet purchases"
                value={data.method === "wallet"}
                change={(enabled) => {
                  setData({
                    ...data,
                    method: enabled ? "wallet" : undefined,
                    ...(enabled
                      ? {
                          fee_mode: data.fee_mode || "customer",
                          rate_mode: data.rate_mode || "fixed",
                          currencies: ["USD"],
                          routes: [],
                        }
                      : {}),
                  });
                }}
              />
              <p>
                New purchases require a published wallet agreement. Review its
                customer wording and remedies before publishing. The owner
                controls new top-up fees, rate and minimums in Wallet settings.
              </p>
              <NumberInput
                name="window_minutes"
                label="Local checkout window in minutes (15–1440)"
                value={data.window_minutes}
                change={(window_minutes) => {
                  setData({ ...data, window_minutes });
                }}
              />
              <p>
                Wallet purchases use USD. Customers choose a supported coin and
                network on NOWPayments when adding funds.
              </p>
              {!data.currencies.includes("USD") && (
                <Check
                  name="currencies"
                  label="Enable USD pricing"
                  value={false}
                  change={() => {
                    setData({ ...data, currencies: ["USD"] });
                  }}
                />
              )}
            </Disclosure>
          </div>
        </fieldset>
        {preview && (
          <section
            ref={previewPanel}
            tabIndex={-1}
            className="catalog-section"
            aria-label="Saved policy customer preview"
          >
            <p className="eyebrow">
              Admin workspace · Private customer preview · Revision{" "}
              {saved.version}
            </p>
            <h3>Review before publishing</h3>
            <PolicyPreview policy={saved.draft} />
            <fieldset
              disabled={busy || stale || dirty || unavailable || locked}
            >
              <legend>Publish the reviewed revision</legend>
              <Check
                label="I reviewed these exact saved payment and remedy terms for customers"
                value={reviewed}
                change={setReviewed}
              />
              <Action disabled={!reviewed} onClick={() => void save("publish")}>
                Publish payment policy
              </Action>
            </fieldset>
          </section>
        )}
      </section>
    </FieldValidation>
  );
}
