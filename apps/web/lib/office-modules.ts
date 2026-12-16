export type OfficeModule = {
  slug: string;
  title: string;
  group: string;
  hint: string;
  columns: string[];
};

export const officeModules: OfficeModule[] = [
  {
    slug: "content-types",
    title: "Content Type",
    group: "Download Center",
    hint: "Types used to group files in the download center.",
    columns: ["Type", "Description"],
  },
  {
    slug: "content-list",
    title: "Content List",
    group: "Download Center",
    hint: "Files available to staff. Assignments stay under Study Material.",
    columns: ["Title", "Type", "Class", "Date"],
  },
  {
    slug: "shared-content",
    title: "Shared Content List",
    group: "Download Center",
    hint: "Files shared with students or parents.",
    columns: ["Title", "Shared with", "Date"],
  },
  {
    slug: "videos",
    title: "Video List",
    group: "Download Center",
    hint: "Recorded or linked videos. Live sessions are under LMS → All Courses.",
    columns: ["Title", "Class", "Link", "Date"],
  },
  {
    slug: "pending-courses",
    title: "Pending Course",
    group: "LMS",
    hint: "Live classes that are scheduled but not started. Active rooms are in All Courses.",
    columns: ["Course", "Date", "Audience", "Status"],
  },
  {
    slug: "enroll-history",
    title: "Enroll History",
    group: "LMS",
    hint: "Who was invited to a live class. Live rooms are in All Courses.",
    columns: ["Student", "Course", "Date"],
  },
  {
    slug: "purchase-log",
    title: "Purchase Log",
    group: "LMS",
    hint: "Course fee sales. School fee invoices are under Fees.",
    columns: ["Student", "Course", "Amount", "Date"],
  },
  {
    slug: "course-categories",
    title: "Category List",
    group: "LMS",
    hint: "Categories for grouping live courses.",
    columns: ["Category", "Courses"],
  },
  {
    slug: "course-levels",
    title: "Course Level",
    group: "LMS",
    hint: "Levels such as beginner or advanced for live courses.",
    columns: ["Level", "Courses"],
  },
  {
    slug: "vimeo-settings",
    title: "Vimeo Settings",
    group: "LMS",
    hint: "NEPATRONIX live class does not use Vimeo. Host sessions from All Courses.",
    columns: ["Setting", "Value"],
  },
];

export function officeModule(slug: string) {
  return officeModules.find((item) => item.slug === slug) ?? null;
}
