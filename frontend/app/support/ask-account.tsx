import { useI18n } from "../i18n/provider";
import { useShownUser } from "../identity/shown-user";
import { StartConversation, StartDialog } from "./new";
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
  useShownUser("customer", person);
  return (
    <StartDialog
      className="market-ask"
      title={t("resale:market.askAboutThisAccount", {
        defaultValue: "Ask about this account",
      })}
      close={close}
    >
      {(form) => (
        <StartConversation
          question
          initial={t("support:new.listingQuestion", {
            defaultValue: "Question about account {{listing}}",
            listing,
          })}
          slug=""
          {...form}
        />
      )}
    </StartDialog>
  );
}
