export const VISITOR_ID_HELP = "Citizenship, national ID, or passport. 6–20 letters, digits, and hyphens (e.g. 12-01-75-12345).";
export const VISITOR_ID_WARN = "ID must be 6–20 letters, digits, and hyphens, with at least 4 digits. Example: 12-01-75-12345.";

export function visitorIdValue(value: string) {
  return value.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 20);
}

export function visitorIdHasInvalid(value: string) {
  return [...value].some((ch) => !/[A-Za-z0-9-]/.test(ch));
}

export function visitorIdIsValid(id: string) {
  return /^[A-Z0-9-]{6,20}$/.test(id) && (id.match(/\d/g) ?? []).length >= 4;
}

export function visitorIdSaveError(id: string, hint: string) {
  if (hint) return hint;
  if (!id) return "ID is required.";
  if (!visitorIdIsValid(id)) return VISITOR_ID_WARN;
  return "";
}
