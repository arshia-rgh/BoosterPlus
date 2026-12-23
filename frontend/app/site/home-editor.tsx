import { useI18n } from "../i18n/provider";
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { focusValidationTarget } from "../ui/form-validation";
import { tabRow } from "../ui/primitives/tabs";
import "../admin/staff-page.css";
import "./home-editor.css";

export const homeSections = [
  ["introduction", "Introduction"],
  ["story", "Story & artwork"],
  ["contact", "Contact"],
  ["services", "Service introductions"],
  ["statistics", "Public statistics"],
  ["faqs", "FAQs"],
  ["featured", "Featured offerings"],
] as const;
export type HomeSection = (typeof homeSections)[number][0];

export function useHomeNavigation() {
  const [section, setSection] = useState<HomeSection>("introduction");
  const id = useId();
  const pending = useRef<HTMLElement | null>(null);
  const moveFocus = useRef(false);
  const choose = useCallback((next: HomeSection) => {
    pending.current = null;
    moveFocus.current = true;
    setSection(next);
  }, []);
  const reveal = useCallback((target: HTMLElement) => {
    const key = target.closest<HTMLElement>("[data-home-section]")?.dataset
      .homeSection;
    const found = homeSections.find(([candidate]) => candidate === key)?.[0];
    if (!found) return;
    pending.current = target;
    moveFocus.current = true;
    setSection(found);
  }, []);
  useEffect(() => {
    if (!moveFocus.current) return;
    const panel = document
      .getElementById(`${id}-fields`)
      ?.querySelector<HTMLElement>(`[data-home-section="${section}"]`);
    if (!panel || panel.closest("[hidden]")) return;
    const field = pending.current;
    pending.current = null;
    moveFocus.current = false;
    if (
      field?.isConnected &&
      panel.contains(field) &&
      field.getAttribute("aria-invalid") === "true" &&
      !field.matches(":disabled")
    ) {
      focusValidationTarget(field);
    } else if (!panel.contains(document.activeElement)) {
      panel.focus({ preventScroll: true });
    }
  }, [section, id]);
  return { section, choose, reveal, id };
}
export type HomeNavigation = ReturnType<typeof useHomeNavigation>;

export function HomeSectionNavigation({
  navigation,
}: {
  navigation: HomeNavigation;
}) {
  const { t } = useI18n("site");
  return (
    <nav
      ref={tabRow}
      className="staff-tabs"
      data-content-navigation
      aria-label={t("homeEditor.homepageEditingSections", {
        defaultValue: "Homepage editing sections",
      })}
    >
      {homeSections.map(([key, label]) => (
        <button
          key={key}
          type="button"
          className="staff-tab"
          aria-current={navigation.section === key ? "page" : undefined}
          aria-controls={`${navigation.id}-${key}`}
          onClick={() => {
            navigation.choose(key);
          }}
        >
          {t(`homeEditor.sections.${key}`, { defaultValue: label })}
        </button>
      ))}
    </nav>
  );
}

export function HomeSectionPanel({
  section,
  navigation,
  children,
}: {
  section: HomeSection;
  navigation: HomeNavigation;
  children: ReactNode;
}) {
  const { t } = useI18n("site");
  const title = t(`homeEditor.sections.${section}`, {
    defaultValue: homeSections.find(([key]) => key === section)?.[1] ?? section,
  });
  return (
    <section
      id={`${navigation.id}-${section}`}
      className="content-fields"
      data-home-section={section}
      hidden={navigation.section !== section}
      tabIndex={-1}
      aria-label={title}
    >
      {children}
    </section>
  );
}
