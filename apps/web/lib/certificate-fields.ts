import { isPersonName } from "@/lib/person-name";

export const CONDUCT_GRADES = ["Excellent", "Very Good", "Good", "Satisfactory", "Fair", "Needs Improvement"] as const;

export const CERT_NAME_WARN =
  "Certificate name accepts letters, spaces, hyphens, and apostrophes only. Numbers, emoji, and special characters are not allowed.";

export const DUES_NOTE_WARN =
  "Dues note must be a short sentence (at least two words). Numbers-only, emoji, and special characters are not allowed.";

export const CONDUCT_WARN = "Choose a conduct grade from the list.";

export function conductGrade(value: string) {
  const match = CONDUCT_GRADES.find((item) => item.toLowerCase() === value.trim().toLowerCase());
  return match ?? "";
}

export function certificateNameError(name: string, required = true) {
  if (!name.trim()) return required ? "Certificate name is required." : "";
  if (!isPersonName(name)) return CERT_NAME_WARN;
  return "";
}

function isEmojiOrSymbol(cp: number) {
  return (
    cp === 0x200d ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    (cp >= 0x2600 && cp <= 0x27bf) ||
    (cp >= 0x1f000 && cp <= 0x1ffff)
  );
}

export function isMeaningfulNote(value: string) {
  const note = value.trim();
  if (note.length < 10) return false;
  let letters = 0;
  for (const ch of note) {
    if (ch === " " || ".,;:'\"-()".includes(ch)) continue;
    const cp = ch.codePointAt(0) ?? 0;
    if (isEmojiOrSymbol(cp)) return false;
    if (cp >= 48 && cp <= 57) continue;
    if ((cp >= 65 && cp <= 90) || (cp >= 97 && cp <= 122)) {
      letters += 1;
      continue;
    }
    if (cp <= 0x7f) return false;
    if (/^\p{L}$/u.test(ch)) {
      letters += 1;
      continue;
    }
    if (/^\p{M}$/u.test(ch)) continue;
    return false;
  }
  const words = note.split(/\s+/).filter((word) => /\p{L}/u.test(word));
  return letters >= 8 && words.length >= 2;
}

export function duesNoteError(value: string, required = true) {
  if (!value.trim()) return required ? "Dues note is required." : "";
  if (!isMeaningfulNote(value)) return DUES_NOTE_WARN;
  return "";
}

export function conductError(value: string) {
  if (!conductGrade(value)) return CONDUCT_WARN;
  return "";
}
