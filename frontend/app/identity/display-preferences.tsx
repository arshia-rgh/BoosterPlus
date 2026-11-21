import { useI18n } from "../i18n/provider";
import { LanguageSelector } from "../i18n/selector";
export function DisplayPreferences() {
  const { t } = useI18n("identity");
  return (
    <section
      className="account-panel"
      aria-labelledby="display-preferences-title"
    >
      <h2 id="display-preferences-title">
        {t("displayPreferences.languageAndTimes", {
          defaultValue: "Language and times",
        })}
      </h2>
      <LanguageSelector showLabel />
      <p>
        {t("displayPreferences.datesAndTimesUseYourDeviceSTimezone", {
          defaultValue:
            "Dates and times use your device’s time zone unless labeled UTC.",
        })}
      </p>
    </section>
  );
}
