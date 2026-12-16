export const LMS_HOSTS = [
  "self",
  "youtube",
  "url",
  "vimeo",
  "iframe",
  "image",
  "pdf",
  "word",
  "excel",
  "powerpoint",
  "text",
  "zip",
] as const;

export type LmsHost = (typeof LMS_HOSTS)[number];

export function defaultLmsSettings(tenantId: string) {
  return {
    tenantId,
    adminCommission: "30.00",
    teacherCommission: "70.00",
    showReview: false,
    showInstructorReview: true,
    showQa: true,
    lmsCheckout: true,
    payLater: false,
    payLaterDueDay: 10,
    payLaterMessage: "Hello Your Payment Will Be Adds Into Fees",
    hosts: [...LMS_HOSTS],
    showInstructorEnrolled: true,
    autoApproveCourse: false,
    showInstructorCourses: true,
    lessonCompleteManually: false,
    videoSeekBar: false,
    youtubeDefaultPlayer: false,
  };
}

export function parseHosts(value: unknown) {
  if (!Array.isArray(value)) return [...LMS_HOSTS];
  return value.filter((item): item is LmsHost => typeof item === "string" && LMS_HOSTS.includes(item as LmsHost));
}

export function parseFlag(value: unknown, fallback: boolean) {
  if (value === true || value === "true" || value === "enable") return true;
  if (value === false || value === "false" || value === "disable") return false;
  return fallback;
}

export function commissionShares(amount: number, adminPct: number, teacherPct: number) {
  const adminShare = Math.round(amount * adminPct) / 100;
  const teacherShare = Math.round((amount - adminShare) * 100) / 100;
  return { adminShare, teacherShare };
}
