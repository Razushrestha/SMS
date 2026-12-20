export type NavChild = { label: string; href: string; locked?: boolean };
export type NavItem = {
  label: string;
  href?: string;
  icon: string;
  group?: string;
  badge?: string;
  children?: NavChild[];
};

export const nav: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: "fa-light fa-house" },
  { label: "AI Assistant", href: "/admin/assistant", icon: "fa-light fa-sparkles" },
  {
    label: "Admin Section",
    icon: "fa-light fa-user-gear",
    group: "Administration",
    children: [
      { label: "Admission Query", href: "/admin/office/admission-query" },
      { label: "Visitor Book", href: "/admin/office/visitors" },
      { label: "Complaint", href: "/admin/office/complaints" },
      { label: "Postal Receive", href: "/admin/office/postal-receive" },
      { label: "Postal Dispatch", href: "/admin/office/postal-dispatch" },
      { label: "Phone Call Log", href: "/admin/office/phone-calls" },
      { label: "Admin Setup", href: "/admin/administration/setup" },
      { label: "ID Card", href: "/admin/administration/id-cards" },
      { label: "Certificate", href: "/admin/certificates/templates" },
      { label: "Generate Certificate", href: "/admin/certificates" },
      { label: "Generate ID Card", href: "/admin/administration/id-cards/generate" },
    ],
  },
  {
    label: "Academics",
    icon: "fa-light fa-graduation-cap",
    group: "Administration",
    children: [
      { label: "Optional Subject", href: "/admin/academics/optional-subjects" },
      { label: "Section", href: "/admin/academics/sections" },
      { label: "Class", href: "/admin/classes" },
      { label: "Subjects", href: "/admin/subjects" },
      { label: "Assign Class Teacher", href: "/admin/academics/class-teachers" },
      { label: "Assign Subject", href: "/admin/subjects/assign" },
      { label: "Class Room", href: "/admin/timetable/rooms" },
      { label: "Class Routine", href: "/admin/academics/class-routine" },
    ],
  },
  {
    label: "Study Material",
    icon: "fa-light fa-folder",
    group: "Administration",
    children: [
      { label: "Upload Content", href: "/admin/office/upload-content" },
      { label: "Assignment", href: "/admin/office/assignment" },
      { label: "Syllabus", href: "/admin/office/syllabus" },
      { label: "Other Downloads", href: "/admin/office/other-downloads" },
    ],
  },
  {
    label: "Lesson Plan",
    icon: "fa-light fa-list",
    group: "Administration",
    children: [
      { label: "Lesson", href: "/admin/office/lessons" },
      { label: "Topic", href: "/admin/office/topics" },
      { label: "Topic Overview", href: "/admin/office/topic-overview" },
      { label: "Lesson Plan", href: "/admin/office/lesson-plan" },
      { label: "Lesson Plan Overview", href: "/admin/office/lesson-plan-overview" },
    ],
  },
  {
    label: "Bulk Print",
    icon: "fa-light fa-print",
    group: "Administration",
    children: [
      { label: "ID Card", href: "/admin/administration/id-cards/generate" },
      { label: "Certificate", href: "/admin/certificates" },
      { label: "Payroll Bulk Print", href: "/admin/salary/sheet" },
      { label: "Fees Invoice Bulk Print", href: "/admin/fees/invoices/bulk" },
      { label: "Fees Invoice Bulk Print Settings", href: "/admin/fees/invoices/settings" },
    ],
  },
  {
    label: "Download Center",
    icon: "fa-light fa-download",
    group: "Administration",
    children: [
      { label: "Content Type", href: "/admin/office/content-types" },
      { label: "Content List", href: "/admin/office/content-list" },
      { label: "Shared Content List", href: "/admin/office/shared-content" },
      { label: "Video List", href: "/admin/office/videos" },
    ],
  },
  {
    label: "LMS",
    icon: "fa-light fa-chalkboard-user",
    group: "Administration",
    badge: "Addon",
    children: [
      { label: "All Courses", href: "/admin/lms/courses" },
      { label: "Add Course", href: "/admin/lms/courses/new" },
      { label: "Pending Course", href: "/admin/lms/pending" },
      { label: "Enroll History", href: "/admin/lms/enroll" },
      { label: "Purchase Log", href: "/admin/lms/purchase" },
      { label: "LMS Fees Invoice", href: "/admin/lms/invoices" },
      { label: "Category List", href: "/admin/lms/categories" },
      { label: "Course Level", href: "/admin/lms/levels" },
      { label: "Vimeo Settings", href: "/admin/lms/vimeo" },
      { label: "Settings", href: "/admin/lms/settings" },
    ],
  },
  {
    label: "Student Info",
    icon: "fa-light fa-user-graduate",
    group: "Student",
    children: [
      { label: "Student Category", href: "/admin/students/categories" },
      { label: "Add Student", href: "/admin/students/new" },
      { label: "Student List", href: "/admin/students" },
      { label: "Multi Class Student", href: "/admin/students/multi-class" },
      { label: "Delete Student Record", href: "/admin/students/delete" },
      { label: "Unassigned Student", href: "/admin/students/unassigned" },
      { label: "Student Attendance", href: "/admin/attendance" },
      { label: "Student Group", href: "/admin/students/groups" },
      { label: "Student Promote", href: "/admin/students/promote" },
      { label: "Disabled Students", href: "/admin/students/status" },
      { label: "Subject Wise Attendance", href: "/admin/attendance/subject" },
      { label: "Student Export", href: "/admin/students/report" },
      { label: "SMS Sending Time", href: "/admin/students/sms-time" },
      { label: "Manage Families", href: "/admin/families" },
      { label: "Admission Letter", href: "/admin/students/letter" },
      { label: "Student ID Cards", href: "/admin/students/cards" },
      { label: "Student Login Credentials", href: "/admin/students/login" },
    ],
  },
  {
    label: "Behaviour Records",
    icon: "fa-light fa-clipboard-list",
    group: "Student",
    children: [
      { label: "Incidents", href: "/admin/behaviour/incidents" },
      { label: "Assign Incident", href: "/admin/behaviour/assign" },
      { label: "Student Incident Report", href: "/admin/behaviour/student-report" },
      { label: "Student Behaviour Rank Report", href: "/admin/behaviour" },
      { label: "Class Section Wise Rank Report", href: "/admin/behaviour/class-report" },
      { label: "Incident Wise Report", href: "/admin/behaviour/incident-report" },
      { label: "Settings", href: "/admin/behaviour/settings" },
    ],
  },
  {
    label: "Fees",
    icon: "fa-light fa-wallet",
    group: "Student",
    children: [
      { label: "Fees Group", href: "/admin/fees/categories" },
      { label: "Fees Type", href: "/admin/fees/structure" },
      { label: "Fees Invoice", href: "/admin/fees/invoices" },
      { label: "Bank Payment", href: "/admin/fees/bank" },
      { label: "Fees Carry Forward", href: "/admin/fees/carry" },
    ],
  },
  {
    label: "HomeWork",
    icon: "fa-light fa-book",
    group: "Student",
    children: [
      { label: "Add Homework", href: "/admin/homework?view=add" },
      { label: "Homework List", href: "/admin/homework?view=list" },
      { label: "Homework Report", href: "/admin/homework?view=report" },
    ],
  },
  {
    label: "Library",
    icon: "fa-light fa-book-open",
    group: "Student",
    children: [
      { label: "Add Book", href: "/admin/library/books/new" },
      { label: "Book List", href: "/admin/library/books" },
      { label: "Book Categories", href: "/admin/library/categories" },
      { label: "Add Member", href: "/admin/library/members" },
      { label: "Issue/Return Book", href: "/admin/library/issue" },
      { label: "All Issued Book", href: "/admin/library/issued" },
      { label: "Subject", href: "/admin/library/subjects" },
    ],
  },
  {
    label: "Transport",
    icon: "fa-light fa-bus",
    group: "Student",
    children: [
      { label: "Routes", href: "/admin/transport/routes" },
      { label: "Vehicle", href: "/admin/transport/vehicles" },
      { label: "Assign Vehicle", href: "/admin/transport/assign" },
    ],
  },
  {
    label: "Dormitory",
    icon: "fa-light fa-bed",
    group: "Student",
    children: [
      { label: "Dormitory Rooms", href: "/admin/dormitory/rooms" },
      { label: "Dormitory", href: "/admin/dormitory" },
      { label: "Room Type", href: "/admin/dormitory/types" },
    ],
  },
  {
    label: "Examination",
    icon: "fa-light fa-file-pen",
    group: "Exam",
    children: [
      { label: "Exam Type", href: "/admin/exams/types" },
      { label: "Exam Setup", href: "/admin/exams/setup" },
      { label: "Exam Schedule", href: "/admin/exams/schedule" },
      { label: "Exam Attendance", href: "/admin/exams/attendance" },
      { label: "Marks Register", href: "/admin/exams/marks" },
      { label: "Marks Grade", href: "/admin/exams/grades" },
      { label: "Send Marks By SMS", href: "/admin/exams/marks-sms" },
      { label: "Marksheet Report", href: "/admin/exams/marksheet" },
      { label: "Create New Exam", href: "/admin/exams" },
      { label: "Result Card", href: "/admin/report-cards" },
      { label: "Student Progress Report", href: "/admin/report-cards/progress" },
    ],
  },
  {
    label: "Exam Plan",
    icon: "fa-light fa-clipboard-list",
    group: "Exam",
    children: [
      { label: "Admit Card", href: "/admin/exam-plan/admit-cards" },
      { label: "Seat Plan", href: "/admin/exam-plan/seat-plan" },
    ],
  },
  {
    label: "Online Exam",
    icon: "fa-light fa-file-magnifying-glass",
    group: "Exam",
    children: [
      { label: "Question Group", href: "/admin/online-exam/question-groups" },
      { label: "Question Bank", href: "/admin/online-exam/question-bank" },
      { label: "Online Exam", href: "/admin/online-exam" },
    ],
  },
  {
    label: "Human Resource",
    icon: "fa-light fa-users",
    group: "HR",
    children: [
      { label: "Designation", href: "/admin/hr/designations" },
      { label: "Department", href: "/admin/hr/departments" },
      { label: "Add Staff", href: "/admin/employees/new" },
      { label: "Staff Directory", href: "/admin/employees" },
      { label: "Staff Attendance", href: "/admin/attendance/employees" },
      { label: "Payroll", href: "/admin/salary" },
    ],
  },
  {
    label: "Teacher Evaluation",
    icon: "fa-light fa-star",
    group: "HR",
    children: [
      { label: "Approved Report", href: "/admin/hr/evaluation/approved" },
      { label: "Pending Report", href: "/admin/hr/evaluation/pending" },
      { label: "Teacher Wise Report", href: "/admin/hr/evaluation/teacher-wise" },
      { label: "Settings", href: "/admin/hr/evaluation/settings" },
    ],
  },
  {
    label: "Leave",
    icon: "fa-light fa-calendar",
    group: "HR",
    children: [
      { label: "Apply Leave", href: "/admin/hr/leave/apply" },
      { label: "Approve Leave Request", href: "/admin/hr/leave/approve" },
      { label: "Pending Leave Request", href: "/admin/hr/leave/pending" },
      { label: "Leave Define", href: "/admin/hr/leave/define" },
      { label: "Leave Type", href: "/admin/hr/leave/types" },
    ],
  },
  {
    label: "Role & Permission",
    icon: "fa-light fa-user-lock",
    group: "HR",
    children: [
      { label: "Login Permission", href: "/admin/employees/login" },
      { label: "Role", href: "/admin/settings/roles" },
      { label: "Due Fees Login Permission", href: "/admin/hr/roles/due-fees-login" },
    ],
  },
  {
    label: "Employees",
    icon: "fa-light fa-briefcase",
    children: [
      { label: "All Employees", href: "/admin/employees" },
      { label: "Add New", href: "/admin/employees/new" },
      { label: "Staff ID Cards", href: "/admin/employees/cards" },
      { label: "Job Letter", href: "/admin/employees/letter" },
      { label: "Manage Login", href: "/admin/employees/login", locked: true },
      { label: "Roles & Permissions", href: "/admin/settings/roles", locked: true },
    ],
  },
  {
    label: "Accounts",
    icon: "fa-light fa-wallet",
    children: [
      { label: "Chart Of Account", href: "/admin/accounts" },
      { label: "Add Income", href: "/admin/accounts/income" },
      { label: "Add Expense", href: "/admin/accounts/expense" },
      { label: "Account Statement", href: "/admin/accounts/statement" },
      { label: "Audit", href: "/admin/audit" },
    ],
  },
  {
    label: "Fee Collection",
    icon: "fa-light fa-money-bill",
    children: [
      { label: "Fees Overview", href: "/admin/fees/overview" },
      { label: "Generate Fee Invoice", href: "/admin/fees/invoices" },
      { label: "Collect Fees", href: "/admin/fees" },
      { label: "Payment History", href: "/admin/fees/history" },
      { label: "Fees Paid Slips", href: "/admin/fees/slips" },
      { label: "Fees Defaulters", href: "/admin/fees/defaulters" },
      { label: "Discounts & Scholarships", href: "/admin/fees/discounts" },
      { label: "Fee Refunds", href: "/admin/fees/refunds" },
      { label: "Fees Reports", href: "/admin/fees/report" },
    ],
  },
  {
    label: "Fee Configuration",
    icon: "fa-light fa-sliders",
    children: [
      { label: "Fees Group", href: "/admin/fees/categories" },
      { label: "Fees Type", href: "/admin/fees/structure" },
      { label: "Fee Installments & Due Dates", href: "/admin/fees/installments" },
      { label: "Payment Methods", href: "/admin/fees/methods" },
      { label: "Fee Settings", href: "/admin/fees/settings" },
    ],
  },
  {
    label: "Salary",
    icon: "fa-light fa-credit-card",
    children: [
      { label: "Pay Salary", href: "/admin/salary" },
      { label: "Salary Paid Slip", href: "/admin/salary/slips" },
      { label: "Salary Sheet", href: "/admin/salary/sheet" },
      { label: "Salary Report", href: "/admin/salary/report" },
    ],
  },
  {
    label: "Attendance",
    icon: "fa-light fa-hand",
    children: [
      { label: "Students Attendance", href: "/admin/attendance" },
      { label: "Employees Attendance", href: "/admin/attendance/employees" },
      { label: "Class wise Report", href: "/admin/attendance/reports/classes" },
      { label: "Students Attendance Report", href: "/admin/attendance/reports" },
      { label: "Employees Attendance Report", href: "/admin/attendance/reports/employees" },
    ],
  },
  {
    label: "Timetable",
    icon: "fa-light fa-calendar",
    children: [
      { label: "Timetable Overview", href: "/admin/timetable" },
      { label: "Create Timetable", href: "/admin/timetable/create" },
      { label: "Generate Timetable", href: "/admin/timetable/generate" },
      { label: "Class Timetable", href: "/admin/timetable/class" },
      { label: "Teacher Timetable", href: "/admin/timetable/teacher" },
      { label: "Room Timetable", href: "/admin/timetable/room" },
      { label: "Substitution & Adjustments", href: "/admin/timetable/substitutions" },
    ],
  },
  {
    label: "Timetable Settings",
    icon: "fa-light fa-sliders",
    children: [
      { label: "Weekdays", href: "/admin/timetable/weekdays" },
      { label: "Periods & Breaks", href: "/admin/timetable/periods" },
      { label: "Classrooms", href: "/admin/timetable/rooms" },
    ],
  },
  {
    label: "Online Store & POS",
    icon: "fa-light fa-cart-shopping",
    children: [{ label: "Products", href: "/admin/store" }],
  },
  { label: "Messaging", href: "/admin/messages", icon: "fa-light fa-comment" },
  {
    label: "SMS Services",
    icon: "fa-light fa-envelope",
    children: [
      { label: "Free SMS Gateway", href: "/admin/sms" },
      { label: "Branded SMS", href: "/admin/sms" },
      { label: "SMS Templates", href: "/admin/sms" },
    ],
  },
  { label: "Question Paper", href: "/admin/question-paper", icon: "fa-light fa-file-lines" },
  {
    label: "Class Tests",
    icon: "fa-light fa-file-lines",
    children: [
      { label: "Manage Test Marks", href: "/admin/tests" },
      { label: "Test Result", href: "/admin/tests" },
    ],
  },
  {
    label: "Reports",
    icon: "fa-light fa-file-lines",
    children: [
      { label: "Students report Card", href: "/admin/report-cards" },
      { label: "Customised Reports", href: "/admin/reports" },
      { label: "Accounts Report", href: "/admin/accounts/report" },
    ],
  },
  {
    label: "Devices",
    icon: "fa-light fa-microchip",
    children: [
      { label: "RFID", href: "/admin/rfid" },
      { label: "GPS tracking", href: "/admin/gps" },
      { label: "Driver", href: "/admin/gps/drive" },
    ],
  },
];

/** Flat student portal menu — matches eSkooly StudentPortal labels/order (typo Recipt kept). */
export const studentNav: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: "fa-light fa-grip" },
  { label: "Admission Letter", href: "/admin/students/letter", icon: "fa-light fa-id-badge" },
  { label: "My Fees", href: "/admin/fees/portal", icon: "fa-light fa-file-invoice" },
  { label: "Paid Fee Recipt", href: "/admin/fees/slips", icon: "fa-light fa-receipt" },
  { label: "My Timetable", href: "/admin/timetable", icon: "fa-light fa-calendar" },
  { label: "My Report Card", href: "/admin/report-cards", icon: "fa-light fa-chart-bar" },
  { label: "Test Results", href: "/admin/tests", icon: "fa-light fa-chart-pie" },
  { label: "Exam Result", href: "/admin/exams", icon: "fa-light fa-pen" },
  { label: "Home Assignments", href: "/admin/homework", icon: "fa-light fa-book" },
  { label: "Behaviour Records", href: "/admin/behaviour/my", icon: "fa-light fa-clipboard-list" },
  { label: "Online Store", href: "/admin/store", icon: "fa-light fa-cart-shopping" },
  { label: "Messaging", href: "/admin/messages", icon: "fa-light fa-comment" },
  { label: "Live Class", href: "/admin/live", icon: "fa-light fa-video" },
];

/** Parent portal menu — children progress, fees, bus, messages. */
export const parentNav: NavItem[] = [
  { label: "Dashboard", href: "/admin", icon: "fa-light fa-grip" },
  { label: "Attendance", href: "/admin/attendance", icon: "fa-light fa-hand" },
  { label: "My Fees", href: "/admin/fees/portal", icon: "fa-light fa-file-invoice" },
  { label: "Paid Fee Recipt", href: "/admin/fees/slips", icon: "fa-light fa-receipt" },
  { label: "Timetable", href: "/admin/timetable", icon: "fa-light fa-calendar" },
  { label: "Report Card", href: "/admin/report-cards", icon: "fa-light fa-chart-bar" },
  { label: "Test Results", href: "/admin/tests", icon: "fa-light fa-chart-pie" },
  { label: "Exam Result", href: "/admin/exams", icon: "fa-light fa-pen" },
  { label: "Homework", href: "/admin/homework", icon: "fa-light fa-book" },
  { label: "Behaviour Records", href: "/admin/behaviour/my", icon: "fa-light fa-clipboard-list" },
  { label: "Messaging", href: "/admin/messages", icon: "fa-light fa-comment" },
  { label: "Bus Tracking", href: "/admin/gps", icon: "fa-light fa-bus" },
];

export function hrefPath(href: string) {
  return href.split("?")[0] || href;
}

export function navPaths(item: NavItem) {
  if (item.href) return [hrefPath(item.href)];
  return (item.children ?? []).map((child) => hrefPath(child.href));
}
