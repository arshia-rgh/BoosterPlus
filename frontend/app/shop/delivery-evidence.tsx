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
  const [thread, setThread] = useState("");
  const [error, setError] = useState<unknown>(null);
  const [attempt, setAttempt] = useState(0);
  const [key] = useState(() => crypto.randomUUID());
  useEffect(() => {
    let active = true;
    void post(
      "/admin/conversations",
      {
        request_key: key,
        kind: "order",
        order_id: id,
        subject: "Shop delivery support",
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
  }, [id, key, attempt]);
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
          Retry evidence list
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
        <p role="status">Loading delivery evidence…</p>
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
        <section aria-label="Selected proof">
          <p>{selected.body}</p>
          {selected.attachments?.map((id) => (
            <DownloadImage key={id} id={id} admin />
          ))}
        </section>
      )}
      <ErrorNotice error={records.error} />
      <Action variant="secondary" onClick={records.reload}>
        Refresh staff evidence
      </Action>
      {records.loading ? (
        <p role="status">Loading proof…</p>
      ) : (
        <Select
          name="proof_message_id"
          label="Delivery evidence"
          value={chosen}
          change={choose}
          options={[
            ["", "Choose internal staff proof"],
            ...proofs.map(
              (m) =>
                [
                  m.id,
                  `${formatDate(m.created_at, { style: "date-time", timeZone })} · ${m.body.slice(0, 100)}`,
                ] as const,
            ),
          ]}
        />
      )}
      {!records.loading && !proofs.length && (
        <p>
          Save a scanned proof image as an internal staff proof in Messages,
          then refresh this list.
        </p>
      )}
      {!!records.data?.next && (
        <Action
          onClick={() => {
            choose("");
            setBefore(records.data?.next ?? 0);
          }}
        >
          Earlier evidence
        </Action>
      )}
      {before > 0 && (
        <Action
          onClick={() => {
            choose("");
            setBefore(0);
          }}
        >
          Latest evidence
        </Action>
      )}
    </div>
  );
}
