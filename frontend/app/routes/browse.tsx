import { Outlet } from "../portal-router";
import Surface from "../experience/surface";
import "../experience/experience.css";
import "../ui/type-scale.css";
import { LanguageSuggestion } from "../i18n/language-suggestion";
export default function Browse() {
  return (
    <>
      <LanguageSuggestion />
      <Surface kind="browse">
        <Outlet />
      </Surface>
    </>
  );
}
