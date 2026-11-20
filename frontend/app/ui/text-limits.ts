import type { LocalizedText, ValidationCopy } from "../i18n/message";

const nonSpace = (character: string) => /\P{White_Space}/u.test(character);

/** Go counts Unicode code points, trimming Unicode whitespace only for the minimum. */
export function textLimitIssues(
  path: string,
  value: string,
  maximum: number,
  copy: ValidationCopy,
  minimum?: { count: number; message: LocalizedText },
) {
  if (value.includes("\0"))
    return [
      {
        path,
        message: copy("ui:formValidation.validValue", {
          defaultValue: "Enter a valid value.",
        }),
      },
    ];
  const characters = Array.from(value);
  if (characters.length > maximum)
    return [
      {
        path,
        message: copy("ui:validation.maximumCharacters", {
          defaultValue: "Use {{maximum, number}} characters or fewer.",
          maximum,
        }),
      },
    ];
  if (minimum) {
    const first = characters.findIndex(nonSpace);
    if (
      first < 0 ||
      characters.findLastIndex(nonSpace) - first + 1 < minimum.count
    )
      return [{ path, message: minimum.message }];
  }
  return [];
}
