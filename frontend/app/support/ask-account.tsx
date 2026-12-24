import { useRef, useState } from "react";
import { useI18n } from "../i18n/provider";
import { useShownUser } from "../identity/shown-user";
import { useNavigate } from "../portal-router";
import { Dialog } from "../ui/primitives/dialog";
import { StartConversation } from "./new";
import "./inbox.css";

/** "Ask about this account" (AccountDetail board): opens the conversation. */
export default function AskAccount({
  listing,
  person,
  close,
}: {
  listing: string;
  /** Who opened it; nobody else's sign-in sends this question (#862). */
  person: string;
  close: () => void;
}) {
  const { t } = useI18n("support");
  const navigate = useNavigate();
  useShownUser("customer", person);
  const created = useRef("");
  // A request in flight finishes in the open dialog, never a closed one.
  const [pending, setPending] = useState(false);
  const cancel = () => {
    if (pending) return;
    close();
    // Its first message may have failed: never leave the conversation unseen.
    if (created.current) void navigate("/support/" + created.current);
  };
  return (
    <Dialog
      className="chat-start-dialog market-ask"
      size="md"
      title={t("resale:market.askAboutThisAccount", {
        defaultValue: "Ask about this account",
      })}
      closeLabel={t("support:inbox.close", { defaultValue: "Close" })}
      initialFocus="first-field"
      returnFocus
      onCancel={cancel}
      closeDisabled={pending}
    >
      <StartConversation
        question
        initial={t("support:new.listingQuestion", {
          defaultValue: "Question about account {{listing}}",
          listing,
        })}
        slug=""
        cancel={cancel}
        opened={(id) => {
          created.current = id;
        }}
        pending={setPending}
      />
    </Dialog>
  );
}
