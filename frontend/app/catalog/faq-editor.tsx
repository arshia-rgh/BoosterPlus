import { useI18n } from "../i18n/provider";
import { useContext, useEffect, useRef, useState } from "react";
import { FieldValidation, focusValidationTarget } from "../ui/form-validation";
import { Action, Ordering, Text, move } from "./controls";
import type { Configuration } from "./model";
import { Disclosure } from "../ui/primitives/disclosure";

type FAQ = Configuration["faqs"][number];
type Row = { id: string; initial: FAQ; added: boolean };
const row = (initial: FAQ, added = false): Row => ({
  id: crypto.randomUUID(),
  initial,
  added,
});

function FAQRow({
  entry,
  value,
  index,
  count,
  change,
  reorder,
  remove,
}: {
  entry: Row;
  value: FAQ;
  index: number;
  count: number;
  change: (value: FAQ) => void;
  reorder: (direction: number) => void;
  remove: () => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const trigger = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(entry.added);
  const validation = useContext(FieldValidation);
  const prefix = `faqs.${String(index)}`;
  const invalid = validation?.issues.some(
    (issue) =>
      issue.path === "faqs" ||
      issue.path === prefix ||
      issue.path.startsWith(prefix + "."),
  );
  const edited =
    entry.added ||
    value.question !== entry.initial.question ||
    value.answer !== entry.initial.answer;
  useEffect(() => {
    if (entry.added)
      focusValidationTarget(
        trigger.current
          ?.closest(".disclosure")
          ?.querySelector<HTMLElement>(".disclosure-panel input") ?? null,
      );
  }, [entry.added]);
  return (
    <Disclosure
      triggerRef={trigger}
      data-faq-key={entry.id}
      className="catalog-disclosure catalog-faq-row"
      open={open}
      onToggle={setOpen}
      summary={
        <>
          <strong>
            {index + 1}.{" "}
            {value.question.trim() ||
              t("faqEditor.newQuestion", { defaultValue: "New question" })}
          </strong>
          <span className="quiet">
            {invalid
              ? t("faqEditor.needsAttention", {
                  defaultValue: "Needs attention",
                })
              : edited
                ? t("faqEditor.unsavedEdit", { defaultValue: "Unsaved edit" })
                : t("faqEditor.questionAndAnswer", {
                    defaultValue: "Question and answer",
                  })}
          </span>
        </>
      }
    >
      <div className="catalog-disclosure-body">
        <fieldset className="catalog-faq-fields">
          <legend className="sr-only">
            {t("faqEditor.questionNumber", {
              defaultValue: "FAQ {{number}}",
              number: index + 1,
            })}
          </legend>
          <Text
            name={`${prefix}.question`}
            label={t("faqEditor.question", { defaultValue: "Question" })}
            value={value.question}
            change={(question) => {
              change({ ...value, question });
            }}
          />
          <Text
            name={`${prefix}.answer`}
            label={t("faqEditor.answer", { defaultValue: "Answer" })}
            multiline
            value={value.answer}
            change={(answer) => {
              change({ ...value, answer });
            }}
          />
          <Ordering
            index={index}
            count={count}
            change={reorder}
            remove={remove}
          />
        </fieldset>
      </div>
    </Disclosure>
  );
}

/** Stable row identities preserve open editors and unsent text while ordering FAQs. */
export default function FAQEditor({
  value,
  change,
}: {
  value: Configuration["faqs"];
  change: (value: Configuration["faqs"]) => void;
}) {
  const { t } = useI18n("catalogAdmin");
  const [rows, setRows] = useState(() => value.map((entry) => row(entry)));
  const root = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<string | null>(null);
  if (rows.length !== value.length) {
    setRows(value.map((entry, index) => rows.at(index) ?? row(entry)));
  }
  useEffect(() => {
    const key = pendingFocus.current;
    if (!key) return;
    pendingFocus.current = null;
    const target =
      root.current?.querySelector<HTMLElement>(
        `[data-faq-key="${key}"] > .disclosure-trigger`,
      ) ??
      root.current?.querySelector<HTMLButtonElement>(".catalog-faq-add button");
    target?.focus();
  }, [rows]);
  return (
    <div ref={root} className="catalog-faq-editor">
      <h2>
        {t("faqEditor.frequentlyAskedQuestions", {
          defaultValue: "Frequently asked questions",
        })}
      </h2>
      <p className="quiet">
        {t("faqEditor.openTheQuestionsYouWantToEdit", {
          defaultValue:
            "Open the questions you want to edit. Closing a row keeps its draft text.",
        })}
      </p>
      {value.map((faq, index) => {
        const entry = rows.at(index);
        if (!entry) return null;
        return (
          <FAQRow
            key={entry.id}
            entry={entry}
            value={faq}
            index={index}
            count={value.length}
            change={(next) => {
              change(value.map((item, i) => (i === index ? next : item)));
            }}
            reorder={(direction) => {
              pendingFocus.current = entry.id;
              setRows(move(rows, index, direction));
              change(move(value, index, direction));
            }}
            remove={() => {
              pendingFocus.current =
                rows[index + 1]?.id ?? rows[index - 1]?.id ?? "add";
              setRows(rows.filter((_, i) => i !== index));
              change(value.filter((_, i) => i !== index));
            }}
          />
        );
      })}
      <div className="catalog-faq-add">
        <Action
          disabled={value.length >= 20}
          onClick={() => {
            const next = {
              question: t("faqEditor.newQuestion", {
                defaultValue: "New question",
              }),
              answer: "",
            };
            setRows([...rows, row(next, true)]);
            change([...value, next]);
          }}
        >
          {t("faqEditor.addFAQ", { defaultValue: "Add FAQ" })}
        </Action>
      </div>
    </div>
  );
}
