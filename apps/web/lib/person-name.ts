export const NAME_WARN =
  "Name accepts letters, spaces, hyphens, and apostrophes only. Numbers and special characters are not allowed.";

export function isPersonName(value: string) {
  const name = value.trim();
  if (!name) return false;
  let hasLetter = false;
  for (const ch of name) {
    if (ch === " " || ch === "'" || ch === "-" || ch === ".") continue;
    const cp = ch.codePointAt(0) ?? 0;
    if (cp >= 48 && cp <= 57) return false;
    if (cp === 0x200d || (cp >= 0xfe00 && cp <= 0xfe0f)) return false;
    if ((cp >= 0x2600 && cp <= 0x27bf) || (cp >= 0x1f000 && cp <= 0x1ffff)) return false;
    if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) {
      hasLetter = true;
      continue;
    }
    if (cp <= 0x7f) return false;
    if (/^\p{L}$/u.test(ch)) {
      hasLetter = true;
      continue;
    }
    if (/^\p{M}$/u.test(ch)) continue;
    return false;
  }
  return hasLetter;
}

export function nameSaveError(name: string) {
  if (!name.trim()) return "";
  if (!isPersonName(name)) return NAME_WARN;
  return "";
}

export const LABEL_WARN =
  "Use meaningful text with letters. Numbers-only and random text are not allowed.";

export function isMeaningfulLabel(value: string) {
  if (!isPersonName(value)) return false;
  const latin = [...value].filter((ch) => (ch >= "A" && ch <= "Z") || (ch >= "a" && ch <= "z")).join("");
  const otherLetters = [...value].some((ch) => /^\p{L}$/u.test(ch) && !/[A-Za-z]/.test(ch));
  if (otherLetters) return true;
  if (latin.length < 3) return false;
  const vowels = (latin.match(/[aeiouy]/gi) ?? []).length;
  const unique = new Set(latin.toLowerCase()).size;
  if (latin.length <= 5 && latin === latin.toUpperCase() && unique >= 2) return true;
  if (vowels === 0) return false;
  if (vowels / latin.length < 0.2 && vowels < 2) return false;
  if (latin.length >= 4 && unique < 3) return false;
  return true;
}

export function labelSaveError(value: string, requiredField = false, field = "Name") {
  const raw = value.trim();
  if (!raw) return requiredField ? `${field} is required.` : "";
  if (!isMeaningfulLabel(raw)) return LABEL_WARN;
  return "";
}
