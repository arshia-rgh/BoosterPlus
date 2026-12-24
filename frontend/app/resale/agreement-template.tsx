import { useI18n } from "../i18n/provider";
import { useEffect, useRef, useState } from "react";
import { ErrorNotice } from "../catalog/controls";
import { get } from "../identity/api";
import { Button } from "../ui/primitives";
import { agreementDefaultsSchema } from "./model";
import type { z } from "../validation";

type Defaults = z.infer<typeof agreementDefaultsSchema>;

// Loading is intentional: a template replaces only the fields named by its editor.
export function AgreementTemplate({
  label,
  apply,
}: {
  label: string;
  apply: (defaults: Defaults) => void;
}) {
  const { t } = useI18n("resale");
  const [busy, setBusy] = useState(false),
    [applied, setApplied] = useState(false),
    [error, setError] = useState<unknown>(null);
  const current = useRef(apply);
  const mounted = useRef(false);
  useEffect(() => {
    current.current = apply;
  }, [apply]);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  async function load() {
    if (busy) return;
    setBusy(true);
    setApplied(false);
    setError(null);
    try {
      const defaults = await get(
        "/admin/account-agreement-defaults",
        agreementDefaultsSchema,
      );
      if (mounted.current) {
        current.current(defaults);
        setApplied(true);
      }
    } catch (cause) {
      setError(cause);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="listing-template">
      <Button
        variant="secondary"
        data-size="sm"
        busy={busy}
        busyLabel={t("agreementTemplate.loadingApprovedWording", {
          defaultValue: "Loading approved wording…",
        })}
        onClick={() => void load()}
      >
        {label}
      </Button>
      <p role="status" className="staff-small staff-muted">
        {applied
          ? t("agreementTemplate.approvedWordingAppliedReviewBeforeSaving", {
              defaultValue: "Approved wording applied. Review before saving.",
            })
          : ""}
      </p>
      <ErrorNotice error={error} />
    </div>
  );
}
