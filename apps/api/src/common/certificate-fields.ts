import { BadRequestException } from "@nestjs/common";
import { isAlphabetPersonName } from "./person-name";

export const CONDUCT_GRADES = ["Excellent", "Very Good", "Good", "Satisfactory", "Fair", "Needs Improvement"] as const;

const DUES_NOTE_ERROR =
  "Dues note must be a short sentence (at least two words). Numbers-only, emoji, and special characters are not allowed.";

const CONDUCT_ERROR = `Choose a conduct grade: ${CONDUCT_GRADES.join(", ")}.`;

const CERT_NAME_ERROR =
  "Certificate name accepts letters, spaces, hyphens, and apostrophes only. Numbers, emoji, and special characters are not allowed.";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || value.trim().length === 0) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function isEmojiOrSymbol(cp: number) {
  return (
    cp === 0x200d ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    (cp >= 0x2600 && cp <= 0x27bf) ||
    (cp >= 0x1f000 && cp <= 0x1ffff)
  );
}

function isMeaningfulNote(value: string) {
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

export function certificateTitle(value: unknown) {
  const name = required(value, "Certificate name");
  if (!isAlphabetPersonName(name)) throw new BadRequestException(CERT_NAME_ERROR);
  return name;
}

export function conductGrade(value: unknown) {
  const raw = required(value, "Conduct");
  const match = CONDUCT_GRADES.find((item) => item.toLowerCase() === raw.toLowerCase());
  if (!match) throw new BadRequestException(CONDUCT_ERROR);
  return match;
}

export function duesNote(value: unknown) {
  const note = required(value, "Dues note");
  if (!isMeaningfulNote(note)) throw new BadRequestException(DUES_NOTE_ERROR);
  return note;
}
