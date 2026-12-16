export const SCHOOL_TITLE_ERROR = "Provided characters are not supported for the field";

export function isSchoolTitle(value: string) {
  const title = value.trim();
  if (!title) return false;
  let hasToken = false;
  for (const ch of title) {
    if (ch === " " || ch === "-" || ch === "." || ch === "\u2013") continue;
    const cp = ch.codePointAt(0) ?? 0;
    if (cp === 0x200d || (cp >= 0xfe00 && cp <= 0xfe0f)) return false;
    if ((cp >= 0x2600 && cp <= 0x27bf) || (cp >= 0x1f000 && cp <= 0x1ffff)) return false;
    if ((cp >= 48 && cp <= 57) || (cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) {
      hasToken = true;
      continue;
    }
    if (cp <= 0x7f) return false;
    if (/^\p{L}$/u.test(ch) || /^\p{Nd}$/u.test(ch)) {
      hasToken = true;
      continue;
    }
    if (/^\p{M}$/u.test(ch)) continue;
    return false;
  }
  return hasToken;
}
