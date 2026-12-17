export const PHONE_WARN = "Phone accepts digits only. Emoji, letters, and symbols are not allowed.";
export const PHONE_LENGTH_WARN = "Phone must be 10 digits (Nepal mobile). Emoji, letters, and symbols are not allowed.";
export const PHONE_REQUIRED_WARN = "Phone is required. Enter a 10-digit Nepal mobile.";

export function phoneDigits(value: string) {
  return value.replace(/\D/g, "").slice(0, 10);
}

export function phoneHasInvalid(value: string) {
  return [...value].some((ch) => ch < "0" || ch > "9");
}

export function phoneSaveError(phone: string, hint: string) {
  if (hint) return hint;
  if (phone && !/^\d{10}$/.test(phone)) return PHONE_LENGTH_WARN;
  return "";
}

export function phoneSaveErrorRequired(phone: string, hint: string) {
  if (!phoneDigits(phone) && !hint) return PHONE_REQUIRED_WARN;
  return phoneSaveError(phone, hint);
}
