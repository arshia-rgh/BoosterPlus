/** Show enough of a delivery identifier to check it without repeating it in full. */
export function maskedRecipient(value: string) {
  if (!value) return "Not provided";
  const characters = Array.from(value);
  return "••••" + (characters.length > 2 ? characters.slice(-2).join("") : "");
}
