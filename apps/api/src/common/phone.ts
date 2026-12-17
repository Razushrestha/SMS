import { BadRequestException } from "@nestjs/common";

export function nepalMobile(value: unknown, label = "Phone") {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) return null;
  if (/[^\d+\s-]/.test(raw)) {
    throw new BadRequestException(`${label} accepts digits only. Emoji, letters, and symbols are not allowed.`);
  }
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("977") && digits.length === 13) digits = digits.slice(3);
  if (!/^\d{10}$/.test(digits)) {
    throw new BadRequestException(`${label} must be 10 digits (Nepal mobile). Emoji, letters, and symbols are not allowed.`);
  }
  return digits;
}

export function nepalMobileRequired(value: unknown, label = "Phone") {
  const phone = nepalMobile(value, label);
  if (!phone) throw new BadRequestException(`${label} is required.`);
  return phone;
}
