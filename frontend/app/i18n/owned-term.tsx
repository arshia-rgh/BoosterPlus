import { useI18n } from "./provider";
import { ownedTerm } from "./owned-terms";
import "./owned-term.css";

/** Historical records display the original alongside a localized explanation. */
export function OwnedTerm({
  value,
  accepted = false,
}: {
  value: string;
  accepted?: boolean;
}) {
  const { t } = useI18n("terms");
  const translated = ownedTerm(value, t);
  if (!accepted || translated === value)
    return <span dir="auto">{translated}</span>;
  return (
    <>
      <span className="owned-term-block" dir="auto">
        <span className="quiet owned-term-block">
          {t("localizedExplanation", {
            defaultValue: "Translation of the accepted wording",
          })}
        </span>
        {translated}
      </span>
      <span className="owned-term-original">
        <span className="quiet owned-term-block">
          {t("originalAccepted", { defaultValue: "Original accepted wording" })}
        </span>
        <span dir="ltr" lang="en" className="owned-term-block">
          {value}
        </span>
      </span>
    </>
  );
}
