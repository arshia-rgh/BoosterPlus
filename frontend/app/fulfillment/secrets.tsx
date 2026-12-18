import { type Translator } from "../i18n/runtime";
import { Trans } from "react-i18next";
import { useI18n } from "../i18n/provider";
import { useEffect, useId, useRef, useState } from "react";
import { LocalTime } from "../ui/local-time";
import { z } from "../validation";
import { Action, ErrorNotice } from "../catalog/controls";
import { post } from "../identity/api";
import {
  useProtectedReveal,
  useProtectedRevealFocus,
} from "../identity/protected-reveal";
import { useResource } from "../orders/resource";
import { active, secretSchema, type Work } from "./model";
import { pillText } from "../ui/list-rows";
export function CustomerSecret({ work }: { work: Work }) {
  const { t, i18n } = useI18n("fulfillment");
  const base = `/fulfillment/${work.order_id}/secret`,
    status = useResource(
      base + `?revision=${String(work.version)}`,
      secretSchema,
    ),
    [value, setValue] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState<unknown>(null),
    id = useId(),
    mounted = useRef(true),
    retry = useRef<{ key: string; expiry: string } | null>(null);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function submit() {
    setBusy(true);
    setError(null);
    try {
      const bytes = new TextEncoder().encode(value);
      if (!bytes.length || bytes.length > 8192)
        throw new Error(
          t("fulfillment:copy.gameAccessMustFitWithin8KiB", {
            defaultValue: "Game access must fit within 8 KiB.",
          }),
        );
      const prepared = retry.current ?? {
        key: crypto.randomUUID(),
        expiry: new Date(
          Date.now() + Math.max(1, work.secret_hours * 3600 - 60) * 1000,
        ).toISOString(),
      };
      retry.current = prepared;
      const encoded = btoa(String.fromCharCode(...bytes));
      bytes.fill(0);
      await post(
        base,
        {
          version: status.data?.version ?? 0,
          work_version: work.version,
          request_key: prepared.key,
          expires_at: prepared.expiry,
          value: encoded,
        },
        secretSchema,
      );
      if (mounted.current) {
        setValue("");
        retry.current = null;
        status.reload();
      }
    } catch (cause) {
      if (mounted.current) setError(cause);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  async function revoke() {
    setBusy(true);
    try {
      await post(
        base + "/revoke",
        { version: status.data?.version ?? 0 },
        z.unknown(),
      );
      if (mounted.current) {
        setValue("");
        retry.current = null;
        status.reload();
      }
    } catch (cause) {
      if (mounted.current) setError(cause);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  return (
    <section className="catalog-section">
      <h3>
        {t("secrets.temporaryGameAccess", {
          defaultValue: "Temporary game access",
        })}
      </h3>
      <p>
        {t("secrets.useATemporaryGamePasswordNever", {
          defaultValue:
            "Use a temporary password for the game. Never use your Google or email password or your recovery codes. Change the game password when the work is done.",
        })}
      </p>
      <ErrorNotice error={error ?? status.error} />
      {status.data && (
        <p>
          {t("fulfillment:secrets.stateLabel", {
            defaultValue: "Status: {{state}}",
            state: pillText(secretStateLabel(status.data.state, t)),
          })}
          {status.data.state === "active" && status.data.expires_at && (
            <>
              {" "}
              <Trans
                i18n={i18n}
                t={t}
                i18nKey="fulfillment:secrets.expiresAt"
                defaults="\u00b7 expires <time/>"
                components={{
                  time: <LocalTime value={status.data.expires_at} />,
                }}
              />
            </>
          )}
        </p>
      )}
      {active(work) && (
        <>
          <div className="catalog-label">
            <label htmlFor={id}>
              {t("secrets.temporaryGameLoginInstructions", {
                defaultValue: "Temporary game login instructions",
              })}
            </label>
            <textarea
              id={id}
              aria-describedby={id + "-help"}
              autoComplete="off"
              spellCheck={false}
              maxLength={8192}
              value={value}
              disabled={busy}
              onChange={(event) => {
                setValue(event.target.value);
                retry.current = null;
              }}
            />
            <p className="quiet" id={id + "-help"}>
              {t("secrets.onlyAuthorizedStaffCanViewThisYou", {
                defaultValue:
                  "Only authorized staff can view this. You can’t view it after saving.",
              })}
            </p>
          </div>
          <Action
            variant="primary"
            disabled={busy || !value.trim() || !status.data || !!status.error}
            onClick={() => {
              void submit();
            }}
          >
            {t("secrets.saveTemporaryGameAccess", {
              defaultValue: "Save temporary game access",
            })}
          </Action>
        </>
      )}
      {status.data?.state === "active" && (
        <Action
          variant="destructive"
          disabled={busy}
          onClick={() => {
            void revoke();
          }}
        >
          {t("secrets.revokeGameAccess", {
            defaultValue: "Revoke game access",
          })}
        </Action>
      )}
    </section>
  );
}
export function StaffSecret({ work, admin }: { work: Work; admin: boolean }) {
  const { t } = useI18n("fulfillment");
  const { value, busy, error, reveal, hide } = useProtectedReveal(
    `/${admin ? "admin" : "booster"}/fulfillment/${work.order_id}/secret/reveal`,
    30000,
  );
  const {
    result: resultRef,
    problem: problemRef,
    trigger: triggerRef,
    hideExplicitly,
  } = useProtectedRevealFocus(Boolean(value), busy, error, work.order_id);
  if (work.mode !== "account" || !active(work)) return null;
  return (
    <section className="catalog-section">
      <h3>{t("secrets.gameAccess", { defaultValue: "Game access" })}</h3>
      <p>
        {t("secrets.accessIsAuditedAndRequiresRecentAuthenticator", {
          defaultValue:
            "Access is audited and requires recent authenticator or email verification. The value hides after 30 seconds or when this page loses focus.",
        })}
      </p>
      <div
        ref={problemRef}
        tabIndex={-1}
        role="group"
        aria-label={t("secrets.gameAccessNotice", {
          defaultValue: "Game access notice",
        })}
      >
        <ErrorNotice error={error} />
      </div>
      {value ? (
        <>
          <h4 ref={resultRef} tabIndex={-1}>
            {t("secrets.gameAccessReady", {
              defaultValue: "Game access ready",
            })}
          </h4>
          <pre className="secret-value">{value}</pre>
          <Action
            onClick={() => {
              hideExplicitly(hide);
            }}
          >
            {t("secrets.hideGameAccess", { defaultValue: "Hide game access" })}
          </Action>
        </>
      ) : (
        <div ref={triggerRef}>
          <Action
            disabled={busy}
            onClick={() => {
              void reveal();
            }}
          >
            {t("secrets.revealGameAccess", {
              defaultValue: "Reveal game access",
            })}
          </Action>
        </div>
      )}
    </section>
  );
}

function secretStateLabel(state: string, t: Translator): string {
  return (
    new Map([
      [
        "active",
        t("fulfillment:secretState.active", { defaultValue: "active" }),
      ],
      [
        "expired",
        t("fulfillment:secretState.expired", { defaultValue: "expired" }),
      ],
      [
        "deleted",
        t("fulfillment:secretState.deleted", { defaultValue: "deleted" }),
      ],
      [
        "missing",
        t("fulfillment:secretState.missing", { defaultValue: "missing" }),
      ],
    ]).get(state) ??
    t("fulfillment:secretState.unavailable", { defaultValue: "unavailable" })
  );
}
