import { useI18n } from "../i18n/provider";
import { useEffect, useState } from "react";
import { formatDate, useTimeZone } from "../ui/format";
import { Action, ErrorNotice, Select } from "../catalog/controls";
import { post } from "../identity/api";
import { useResource } from "../orders/resource";
import { conversationSchema, messagesSchema } from "../support/model";
import { DownloadImage } from "../media/attachment";

export function EvidenceChoice({
  id,
  chosen,
  choose,
  user,
}: {
  id: string;
  chosen: string;
  choose: (id: string) => void;
  user: string;
}) {
  const { t } = useI18n("shop");
  const [thread, setThread] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [key] = useState(() => crypto.randomUUID());
  // A support request keeps the subject chosen when this dialog opened.
  const [subject] = useState(() =>
    t("deliveryEvidence.shopDeliverySupport", {
      defaultValue: "Shop delivery support",
    }),
  );
  useEffect(() => {
    let active = true;
    void post(
      "/admin/conversations",
      {
        request_key: key,
        kind: "order",
        order_id: id,
        subject,
        slug: "",
      },
      conversationSchema,
    )
      .then((value) => {
        if (active) setThread(value.id);
      })
      .catch((cause: unknown) => {
        if (active) setError(cause);
      });
    return () => {
      active = false;
    };
  }, [id, key, attempt, subject]);
  return (
    <>
      <ErrorNotice error={error} />
      {error && (
        <Action
          onClick={() => {
            setError(null);
            setAttempt((v) => v + 1);
          }}
        >
          {t("deliveryEvidence.retryEvidenceList", {
            defaultValue: "Retry evidence list",
          })}
        </Action>
      )}
      {thread ? (
        <ProofList
          thread={thread}
          chosen={chosen}
          choose={choose}
          user={user}
        />
      ) : !error ? (
        <p role="status">
          {t("deliveryEvidence.loadingDeliveryEvidence", {
            defaultValue: "Loading delivery evidence…",
          })}
        </p>
      ) : null}
    </>
  );
}
function ProofList({
  thread,
  chosen,
  choose,
  user,
}: {
  thread: string;
  chosen: string;
  choose: (id: string) => void;
  user: string;
}) {
  const { t, locale } = useI18n("shop");
  const [before, setBefore] = useState(0);
  const timeZone = useTimeZone();
  const records = useResource(
    `/admin/conversations/${thread}/messages?before=${String(before)}`,
    messagesSchema,
  );
  const proofs =
    records.data?.messages.filter(
      (m) =>
        m.purpose === "proof" &&
        m.visibility === "internal" &&
        m.sender_id === user &&
        !!m.attachments?.length,
    ) ?? [];
  const selected = proofs.find((m) => m.id === chosen);
  return (
    <div>
      {selected && (
        <section
          aria-label={t("deliveryEvidence.selectedProof", {
            defaultValue: "Selected proof",
          })}
        >
          <p>{selected.body}</p>
          {selected.attachments?.map((id) => (
            <DownloadImage key={id} id={id} admin />
          ))}
        </section>
      )}
      <ErrorNotice error={records.error} />
      <Action variant="secondary" onClick={records.reload}>
        {t("deliveryEvidence.refreshStaffEvidence", {
          defaultValue: "Refresh staff evidence",
        })}
      </Action>
      {records.loading ? (
        <p role="status">
          {t("deliveryEvidence.loadingProof", {
            defaultValue: "Loading proof…",
          })}
        </p>
      ) : (
        <Select
          name="proof_message_id"
          label={t("deliveryEvidence.deliveryEvidence", {
            defaultValue: "Delivery evidence",
          })}
          value={chosen}
          change={choose}
          options={[
            [
              "",
              t("deliveryEvidence.chooseInternalStaffProof", {
                defaultValue: "Choose internal staff proof",
              }),
            ],
            ...proofs.map(
              (m) =>
                [
                  m.id,
                  `${formatDate(m.created_at, { style: "date-time", timeZone, locale })} · ${m.body.slice(0, 100)}`,
                ] as const,
            ),
          ]}
        />
      )}
      {!records.loading && !proofs.length && (
        <p>
          {t("deliveryEvidence.saveAScannedProofImageAsAn", {
            defaultValue:
              "Save a scanned proof image as an internal staff proof in Messages, then refresh this list.",
          })}
        </p>
      )}
      {!!records.data?.next && (
        <Action
          onClick={() => {
            choose("");
            setBefore(records.data?.next ?? 0);
          }}
        >
          {t("deliveryEvidence.earlierEvidence", {
            defaultValue: "Earlier evidence",
          })}
        </Action>
      )}
      {before > 0 && (
        <Action
          onClick={() => {
            choose("");
            setBefore(0);
          }}
        >
          {t("deliveryEvidence.latestEvidence", {
            defaultValue: "Latest evidence",
          })}
        </Action>
      )}
    </div>
  );
}
