export const LMS_HOSTS: Array<[string, string]> = [
  ["self", "Self"],
  ["youtube", "Youtube"],
  ["url", "URL"],
  ["vimeo", "Vimeo"],
  ["iframe", "Iframe"],
  ["image", "Image"],
  ["pdf", "PDF"],
  ["word", "Word"],
  ["excel", "Excel"],
  ["powerpoint", "PowerPoint"],
  ["text", "Text"],
  ["zip", "Zip"],
];

export type LmsSettings = {
  adminCommission: string;
  teacherCommission: string;
  showReview: boolean;
  showInstructorReview: boolean;
  showQa: boolean;
  lmsCheckout: boolean;
  payLater: boolean;
  payLaterDueDay: number;
  payLaterMessage: string;
  hosts: string[];
  showInstructorEnrolled: boolean;
  autoApproveCourse: boolean;
  showInstructorCourses: boolean;
  lessonCompleteManually: boolean;
  videoSeekBar: boolean;
  youtubeDefaultPlayer: boolean;
};

export const emptyLmsSettings: LmsSettings = {
  adminCommission: "30",
  teacherCommission: "70",
  showReview: false,
  showInstructorReview: true,
  showQa: true,
  lmsCheckout: true,
  payLater: false,
  payLaterDueDay: 10,
  payLaterMessage: "Hello Your Payment Will Be Adds Into Fees",
  hosts: LMS_HOSTS.map(([id]) => id),
  showInstructorEnrolled: true,
  autoApproveCourse: false,
  showInstructorCourses: true,
  lessonCompleteManually: false,
  videoSeekBar: false,
  youtubeDefaultPlayer: false,
};

export function normalizeLmsSettings(row: Partial<LmsSettings>): LmsSettings {
  return {
    ...emptyLmsSettings,
    ...row,
    adminCommission: String(Number(row.adminCommission ?? emptyLmsSettings.adminCommission)),
    teacherCommission: String(Number(row.teacherCommission ?? emptyLmsSettings.teacherCommission)),
    hosts: row.hosts?.length ? row.hosts : emptyLmsSettings.hosts,
    payLaterDueDay: Number(row.payLaterDueDay ?? emptyLmsSettings.payLaterDueDay),
  };
}
