import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const userRole = pgEnum("user_role", [
  "admin",
  "principal",
  "teacher",
  "accountant",
  "store_manager",
  "employee",
  "student",
  "parent",
  "platform",
]);

export const subscriptionStatus = pgEnum("subscription_status", [
  "trial",
  "active",
  "past_due",
  "suspended",
  "cancelled",
]);

export const tenants = pgTable("tenants", {
  id: uuid("id").primaryKey().defaultRandom(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const tenantPlans = pgTable("tenant_plans", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  planName: text("plan_name").notNull().default("Core"),
  status: subscriptionStatus("status").notNull().default("trial"),
  expiresOn: date("expires_on"),
  notes: text("notes"),
  readerQuota: integer("reader_quota").notNull().default(5),
  cardQuota: integer("card_quota").notNull().default(100),
  vehicleQuota: integer("vehicle_quota").notNull().default(5),
  assistantTokenQuota: integer("assistant_token_quota").notNull().default(20000),
  assistantTokensUsed: integer("assistant_tokens_used").notNull().default(0),
  assistantPeriod: text("assistant_period").notNull().default(""),
  billingInterval: text("billing_interval").notNull().default("yearly"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const institutes = pgTable("institutes", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  targetLine: text("target_line").notNull(),
  phone: text("phone").notNull(),
  website: text("website"),
  email: text("email"),
  address: text("address").notNull(),
  country: text("country").notNull(),
  logoUrl: text("logo_url"),
  timezone: text("timezone").notNull().default("Asia/Kathmandu"),
  dateFormat: text("date_format").notNull().default("d MMMM, yyyy"),
  currency: text("currency").notNull().default("USD"),
  currencySymbol: text("currency_symbol").notNull().default("$"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    role: userRole("role").notNull().default("admin"),
    emailVerified: boolean("email_verified").notNull().default(false),
    verificationTokenHash: text("verification_token_hash"),
    verificationExpiresAt: timestamp("verification_expires_at", { withTimezone: true }),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }),
    dashboardView: text("dashboard_view").notNull().default("classic"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("users_email_unique").on(table.email), uniqueIndex("users_student_once").on(table.studentId)],
);

export const auditEvents = pgTable("audit_events", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
  actorName: text("actor_name").notNull(),
  action: text("action").notNull(),
  detail: text("detail").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const staffRole = pgEnum("staff_role", [
  "principal",
  "management_staff",
  "teacher",
  "accountant",
  "store_manager",
  "other",
]);

export const personStatus = pgEnum("person_status", ["active", "inactive"]);

export const employees = pgTable("employees", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  staffCode: text("staff_code").notNull(),
  name: text("name").notNull(),
  phone: text("phone").notNull().default(""),
  joiningDate: date("joining_date").notNull(),
  staffRole: staffRole("staff_role").notNull(),
  monthlySalary: numeric("monthly_salary", { precision: 12, scale: 2 }).notNull(),
  fatherOrHusband: text("father_or_husband"),
  fatherOrHusbandRelation: text("father_or_husband_relation"),
  nationalId: text("national_id"),
  education: text("education"),
  gender: text("gender"),
  religion: text("religion"),
  bloodGroup: text("blood_group"),
  experience: text("experience"),
  email: text("email"),
  dateOfBirth: date("date_of_birth"),
  address: text("address"),
  photoUrl: text("photo_url"),
  departmentId: uuid("department_id").references(() => staffDepartments.id, { onDelete: "set null" }),
  designationId: uuid("designation_id").references(() => staffDesignations.id, { onDelete: "set null" }),
  showOnWebsite: boolean("show_on_website").notNull().default(false),
  status: personStatus("status").notNull().default("active"),
  portalUsername: text("portal_username"),
  portalPasswordHash: text("portal_password_hash"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  uniqueIndex("employees_portal_username").on(table.tenantId, table.portalUsername),
  uniqueIndex("employees_tenant_code").on(table.tenantId, table.staffCode),
]);

export const staffDepartments = pgTable(
  "staff_departments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("staff_departments_tenant_name").on(table.tenantId, table.name)],
);

export const staffDesignations = pgTable(
  "staff_designations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("staff_designations_tenant_name").on(table.tenantId, table.name)],
);

export const employeeFormSettings = pgTable("employee_form_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  hiddenFields: jsonb("hidden_fields").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const classes = pgTable(
  "classes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    monthlyFee: numeric("monthly_fee", { precision: 12, scale: 2 }).notNull(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("classes_tenant_name").on(table.tenantId, table.name),
    index("classes_teacher_idx").on(table.teacherId),
  ],
);

export const subjects = pgTable(
  "subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    totalMarks: integer("total_marks").notNull(),
    optional: boolean("optional").notNull().default(false),
  },
  (table) => [uniqueIndex("subjects_class_name").on(table.classId, table.name)],
);

export const subjectCatalog = pgTable(
  "subject_catalog",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    kind: text("kind").notNull().default("theory"),
    code: text("code").notNull(),
    optional: boolean("optional").notNull().default(false),
    libraryCategoryId: uuid("library_category_id").references(() => libraryBookCategories.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("subject_catalog_tenant_name").on(table.tenantId, table.name),
    uniqueIndex("subject_catalog_tenant_code").on(table.tenantId, table.code),
  ],
);

export const academicSections = pgTable(
  "academic_sections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("academic_sections_tenant_name").on(table.tenantId, table.name)],
);

export const classSectionAssignments = pgTable(
  "class_section_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id").references(() => employees.id, { onDelete: "set null" }),
  },
  (table) => [
    uniqueIndex("class_section_once").on(table.classId, table.sectionId),
    uniqueIndex("class_teacher_once")
      .on(table.tenantId, table.teacherId)
      .where(sql`${table.teacherId} is not null`),
  ],
);

export const assignedSubjects = pgTable(
  "assigned_subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "cascade" }),
    catalogId: uuid("catalog_id")
      .notNull()
      .references(() => subjectCatalog.id, { onDelete: "cascade" }),
  },
  (table) => [uniqueIndex("assigned_subject_once").on(table.classId, table.sectionId, table.catalogId)],
);

export const teacherEvaluations = pgTable("teacher_evaluations", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  teacherId: uuid("teacher_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  classId: uuid("class_id")
    .notNull()
    .references(() => classes.id, { onDelete: "cascade" }),
  sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
  subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
  submittedBy: text("submitted_by").notNull(),
  rating: numeric("rating", { precision: 4, scale: 1 }).notNull(),
  comment: text("comment").notNull().default(""),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const teacherEvaluationSettings = pgTable("teacher_evaluation_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  evaluationEnabled: boolean("evaluation_enabled").notNull().default(true),
  approvalMode: text("approval_mode").notNull().default("auto"),
  submittedBy: text("submitted_by").notNull().default("student"),
  submissionTime: text("submission_time").notNull().default("any"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const hrSettings = pgTable("hr_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  dueFeesLogin: boolean("due_fees_login").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const leaveTypes = pgTable(
  "leave_types",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
  },
  (table) => [uniqueIndex("leave_types_tenant_name").on(table.tenantId, table.name)],
);

export const leaveDefines = pgTable(
  "leave_defines",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    typeId: uuid("type_id")
      .notNull()
      .references(() => leaveTypes.id, { onDelete: "cascade" }),
    staffRole: text("staff_role").notNull(),
    days: integer("days").notNull().default(0),
  },
  (table) => [uniqueIndex("leave_defines_once").on(table.tenantId, table.typeId, table.staffRole)],
);

export const leaveApplications = pgTable("leave_applications", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  applicantUserId: uuid("applicant_user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
  typeId: uuid("type_id")
    .notNull()
    .references(() => leaveTypes.id, { onDelete: "restrict" }),
  applyDate: date("apply_date").notNull(),
  fromDate: date("from_date").notNull(),
  toDate: date("to_date").notNull(),
  days: integer("days").notNull(),
  reason: text("reason").notNull().default(""),
  fileName: text("file_name"),
  fileData: text("file_data"),
  status: text("status").notNull().default("pending"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const families = pgTable(
  "families",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    guardianName: text("guardian_name"),
    address: text("address"),
    fatherName: text("father_name"),
    fatherPhone: text("father_phone"),
    motherName: text("mother_name"),
    motherPhone: text("mother_phone"),
    status: text("status").notNull().default("active"),
    deactivatedAt: timestamp("deactivated_at", { withTimezone: true }),
    deactivateReason: text("deactivate_reason"),
    deactivatedBy: uuid("deactivated_by"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("families_tenant_code").on(table.tenantId, table.code)],
);

export const familyGuardians = pgTable(
  "family_guardians",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"),
    relation: text("relation").notNull().default("guardian"),
    isPrimary: boolean("is_primary").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("family_guardians_family_idx").on(table.familyId)],
);

export const familyStatusEvents = pgTable(
  "family_status_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    familyId: uuid("family_id")
      .notNull()
      .references(() => families.id, { onDelete: "cascade" }),
    action: text("action").notNull(),
    reason: text("reason"),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorName: text("actor_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("family_status_events_family_idx").on(table.familyId, table.createdAt)],
);

export type StudentAdmissionExtra = {
  bankName?: string;
  bankAccount?: string;
  bankHolder?: string;
  documentNotes?: string;
  parents?: Array<{ name: string; occupation: string; phone: string }>;
  documents?: Array<{ name: string; dataUrl: string }>;
  custom?: Array<{ label: string; value: string }>;
};

export const students = pgTable(
  "students",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    registrationNo: text("registration_no").notNull(),
    name: text("name").notNull(),
    admissionDate: date("admission_date").notNull(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
    categoryId: uuid("category_id").references(() => studentCategories.id, { onDelete: "set null" }),
    familyId: uuid("family_id").references(() => families.id, { onDelete: "set null" }),
    discountPercent: numeric("discount_percent", { precision: 5, scale: 2 }).notNull().default("0"),
    discountType: text("discount_type").notNull().default("percent"),
    discountAmount: numeric("discount_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    discountReason: text("discount_reason").notNull().default(""),
    status: personStatus("status").notNull().default("active"),
    smsPhone: text("sms_phone"),
    photoUrl: text("photo_url"),
    dateOfBirth: date("date_of_birth"),
    gender: text("gender"),
    identificationMark: text("identification_mark"),
    bloodGroup: text("blood_group"),
    disease: text("disease"),
    birthId: text("birth_id"),
    caste: text("caste"),
    previousSchool: text("previous_school"),
    previousId: text("previous_id"),
    note: text("note"),
    orphan: text("orphan"),
    osc: text("osc"),
    religion: text("religion"),
    siblings: text("siblings"),
    address: text("address"),
    portalUsername: text("portal_username"),
    portalPasswordHash: text("portal_password_hash"),
    portalPasswordSetAt: timestamp("portal_password_set_at", { withTimezone: true }),
    fatherName: text("father_name"),
    fatherEducation: text("father_education"),
    fatherNationalId: text("father_national_id"),
    fatherMobile: text("father_mobile"),
    fatherOccupation: text("father_occupation"),
    fatherProfession: text("father_profession"),
    fatherIncome: text("father_income"),
    motherName: text("mother_name"),
    motherEducation: text("mother_education"),
    motherNationalId: text("mother_national_id"),
    motherMobile: text("mother_mobile"),
    motherOccupation: text("mother_occupation"),
    motherProfession: text("mother_profession"),
    motherIncome: text("mother_income"),
    firstName: text("first_name"),
    lastName: text("last_name"),
    rollNo: text("roll_no"),
    email: text("email"),
    academicSession: text("academic_session"),
    guardianRelation: text("guardian_relation"),
    guardianName: text("guardian_name"),
    guardianPhone: text("guardian_phone"),
    guardianEmail: text("guardian_email"),
    extra: jsonb("extra").$type<StudentAdmissionExtra>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("students_tenant_reg").on(table.tenantId, table.registrationNo),
    uniqueIndex("students_portal_username").on(table.tenantId, table.portalUsername),
    index("students_class_status_idx").on(table.tenantId, table.classId, table.status),
  ],
);

export const studentOptionalSubjects = pgTable(
  "student_optional_subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("student_optional_subject_once").on(table.studentId, table.subjectId),
    index("student_optional_subject_class").on(table.subjectId),
  ],
);

export const parentStudents = pgTable(
  "parent_students",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.userId, table.studentId] })],
);

export const accountType = pgEnum("account_type", ["income", "expense"]);

export const entrySource = pgEnum("entry_source", ["manual", "fee", "salary"]);

export const accountHeads = pgTable(
  "account_heads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    serial: integer("serial").notNull().default(1),
    name: text("name").notNull(),
    type: accountType("type").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("account_head_serial_once").on(table.tenantId, table.serial),
    uniqueIndex("account_head_name_once").on(table.tenantId, table.name),
  ],
);

export const statementEntries = pgTable("statement_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  headId: uuid("head_id")
    .notNull()
    .references(() => accountHeads.id, { onDelete: "restrict" }),
  entryDate: date("entry_date").notNull(),
  description: text("description").notNull(),
  income: numeric("income", { precision: 12, scale: 2 }).notNull().default("0"),
  expense: numeric("expense", { precision: 12, scale: 2 }).notNull().default("0"),
  reference: text("reference").notNull().default("by Admin"),
  source: entrySource("source").notNull(),
  origin: text("origin").notNull().default("manual"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
},
  (table) => [index("statement_entries_tenant_date").on(table.tenantId, table.entryDate)],
);

export const customReports = pgTable(
  "custom_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    source: text("source").notNull(),
    columns: jsonb("columns").$type<string[]>().notNull(),
    filter: text("filter").notNull().default("all"),
    fromDate: date("from_date").notNull(),
    toDate: date("to_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("custom_report_name").on(table.tenantId, table.name)],
);

export const feePayments = pgTable("fee_payments", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  statementEntryId: uuid("statement_entry_id").references(() => statementEntries.id, { onDelete: "set null" }),
  feeMonth: text("fee_month").notNull(),
  paidOn: date("paid_on").notNull(),
  monthlyFee: numeric("monthly_fee", { precision: 12, scale: 2 }).notNull(),
  admission: numeric("admission", { precision: 12, scale: 2 }).notNull().default("0"),
  registration: numeric("registration", { precision: 12, scale: 2 }).notNull().default("0"),
  art: numeric("art", { precision: 12, scale: 2 }).notNull().default("0"),
  transport: numeric("transport", { precision: 12, scale: 2 }).notNull().default("0"),
  books: numeric("books", { precision: 12, scale: 2 }).notNull().default("0"),
  uniform: numeric("uniform", { precision: 12, scale: 2 }).notNull().default("0"),
  fine: numeric("fine", { precision: 12, scale: 2 }).notNull().default("0"),
  others: numeric("others", { precision: 12, scale: 2 }).notNull().default("0"),
  previousBalance: numeric("previous_balance", { precision: 12, scale: 2 }).notNull().default("0"),
  discount: numeric("discount", { precision: 12, scale: 2 }).notNull().default("0"),
  total: numeric("total", { precision: 12, scale: 2 }).notNull(),
  deposit: numeric("deposit", { precision: 12, scale: 2 }).notNull(),
  due: numeric("due", { precision: 12, scale: 2 }).notNull(),
  receiptNo: text("receipt_no"),
  method: text("method").notNull().default("cash"),
  reference: text("reference").notNull().default(""),
  remarks: text("remarks").notNull().default(""),
  status: text("status").notNull().default("posted"),
  collectedBy: uuid("collected_by").references(() => users.id, { onDelete: "set null" }),
  invoiceId: uuid("invoice_id"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
},
  (table) => [
    index("fee_payments_month").on(table.tenantId, table.feeMonth),
    index("fee_payments_student").on(table.tenantId, table.studentId),
  ],
);

export const feeScope = pgEnum("fee_scope", ["everyone", "class", "student"]);

export const feeParticulars = pgTable("fee_particulars", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  month: text("month"),
  scope: feeScope("scope").notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }),
  admission: numeric("admission", { precision: 12, scale: 2 }).notNull().default("0"),
  registration: numeric("registration", { precision: 12, scale: 2 }).notNull().default("0"),
  art: numeric("art", { precision: 12, scale: 2 }).notNull().default("0"),
  transport: numeric("transport", { precision: 12, scale: 2 }).notNull().default("0"),
  books: numeric("books", { precision: 12, scale: 2 }).notNull().default("0"),
  uniform: numeric("uniform", { precision: 12, scale: 2 }).notNull().default("0"),
  fine: numeric("fine", { precision: 12, scale: 2 }).notNull().default("0"),
  others: numeric("others", { precision: 12, scale: 2 }).notNull().default("0"),
});

export const bankAccounts = pgTable("bank_accounts", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  branchAddress: text("branch_address").notNull(),
  accountNumber: text("account_number").notNull(),
  instructions: text("instructions").notNull().default(""),
  logoData: text("logo_data").notNull(),
});

export const feeInvoices = pgTable(
  "fee_invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    receiptNo: text("receipt_no").notNull(),
    feeMonth: text("fee_month").notNull(),
    dueDate: date("due_date").notNull(),
    lateFine: numeric("late_fine", { precision: 12, scale: 2 }).notNull().default("0"),
    monthlyFee: numeric("monthly_fee", { precision: 12, scale: 2 }).notNull(),
    admission: numeric("admission", { precision: 12, scale: 2 }).notNull().default("0"),
    registration: numeric("registration", { precision: 12, scale: 2 }).notNull().default("0"),
    art: numeric("art", { precision: 12, scale: 2 }).notNull().default("0"),
    transport: numeric("transport", { precision: 12, scale: 2 }).notNull().default("0"),
    books: numeric("books", { precision: 12, scale: 2 }).notNull().default("0"),
    uniform: numeric("uniform", { precision: 12, scale: 2 }).notNull().default("0"),
    fine: numeric("fine", { precision: 12, scale: 2 }).notNull().default("0"),
    others: numeric("others", { precision: 12, scale: 2 }).notNull().default("0"),
    previousBalance: numeric("previous_balance", { precision: 12, scale: 2 }).notNull().default("0"),
    discount: numeric("discount", { precision: 12, scale: 2 }).notNull().default("0"),
    total: numeric("total", { precision: 12, scale: 2 }).notNull(),
    bankName: text("bank_name").notNull(),
    bankBranch: text("bank_branch").notNull(),
    accountNumber: text("account_number").notNull(),
    instructions: text("instructions").notNull().default(""),
    issuedOn: date("issued_on").notNull(),
    status: text("status").notNull().default("unpaid"),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
    cancelledBy: uuid("cancelled_by").references(() => users.id, { onDelete: "set null" }),
  },
  (table) => [
    uniqueIndex("fee_invoice_receipt").on(table.tenantId, table.receiptNo),
    index("fee_invoices_month").on(table.tenantId, table.feeMonth),
  ],
);

export const feeCarryForwards = pgTable(
  "fee_carry_forwards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    targetMonth: text("target_month").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [uniqueIndex("fee_carry_once").on(table.tenantId, table.studentId, table.targetMonth)],
);

export const feeCategories = pgTable(
  "fee_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    kind: text("kind").notNull().default("recurring"),
    defaultAmount: numeric("default_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("fee_category_name").on(table.tenantId, table.name)],
);

export const feeCategoryClasses = pgTable(
  "fee_category_classes",
  {
    categoryId: uuid("category_id")
      .notNull()
      .references(() => feeCategories.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.categoryId, table.classId] })],
);

export const feeStructures = pgTable(
  "fee_structures",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => feeCategories.id, { onDelete: "restrict" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    frequency: text("frequency").notNull().default("monthly"),
    dueDay: integer("due_day").notNull().default(10),
    lateFineType: text("late_fine_type").notNull().default("none"),
    lateFineValue: numeric("late_fine_value", { precision: 12, scale: 2 }).notNull().default("0"),
    graceDays: integer("grace_days").notNull().default(0),
    installments: boolean("installments").notNull().default(false),
    billMonth: text("bill_month"),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("fee_structures_tenant_class").on(table.tenantId, table.classId)],
);

export type FeeInvoicePrint = {
  invoiceType: "invoice" | "slip";
  showParent: boolean;
  showCashier: boolean;
  showOffice: boolean;
  signatureParent: string;
  signatureCashier: string;
  signatureOfficer: string;
  showSignatureParent: boolean;
  showSignatureCashier: boolean;
  showSignatureOfficer: boolean;
  copyParent: string;
  copyOffice: string;
  copyCashier: string;
};

export const defaultFeeInvoicePrint: FeeInvoicePrint = {
  invoiceType: "slip",
  showParent: true,
  showCashier: true,
  showOffice: true,
  signatureParent: "Parent/Student",
  signatureCashier: "Casier",
  signatureOfficer: "Officer",
  showSignatureParent: true,
  showSignatureCashier: true,
  showSignatureOfficer: true,
  copyParent: "Parent/Student",
  copyOffice: "Office",
  copyCashier: "Casier",
};

export const feeSettings = pgTable("fee_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  invoicePrefix: text("invoice_prefix").notNull().default("INV"),
  receiptPrefix: text("receipt_prefix").notNull().default("RCP"),
  refundPrefix: text("refund_prefix").notNull().default("REF"),
  graceDays: integer("grace_days").notNull().default(0),
  allowPartial: boolean("allow_partial").notNull().default(true),
  requireDiscountApproval: boolean("require_discount_approval").notNull().default(true),
  lateFeeEnabled: boolean("late_fee_enabled").notNull().default(true),
  notifyParents: boolean("notify_parents").notNull().default(true),
  invoicePrint: jsonb("invoice_print").$type<FeeInvoicePrint>().notNull().default(defaultFeeInvoicePrint),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const feeMethods = pgTable(
  "fee_methods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    name: text("name").notNull(),
    instructions: text("instructions").notNull().default(""),
    active: boolean("active").notNull().default(true),
  },
  (table) => [uniqueIndex("fee_method_code").on(table.tenantId, table.code)],
);

export const feeBankPayments = pgTable(
  "fee_bank_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    paidOn: date("paid_on").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    note: text("note").notNull().default(""),
    transactionRef: text("transaction_ref").notNull().default(""),
    fileName: text("file_name").notNull().default(""),
    fileData: text("file_data").notNull().default(""),
    status: text("status").notNull().default("pending"),
    decidedBy: uuid("decided_by").references(() => users.id, { onDelete: "set null" }),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("fee_bank_payments_tenant_date").on(table.tenantId, table.paidOn)],
);

export const feeDiscounts = pgTable(
  "fee_discounts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    mode: text("mode").notNull(),
    value: numeric("value", { precision: 12, scale: 2 }).notNull(),
    categoryId: uuid("category_id").references(() => feeCategories.id, { onDelete: "set null" }),
    fromMonth: text("from_month").notNull(),
    toMonth: text("to_month").notNull(),
    reason: text("reason").notNull().default(""),
    status: text("status").notNull().default("pending"),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("fee_discounts_student").on(table.tenantId, table.studentId, table.status)],
);

export const feeRefunds = pgTable(
  "fee_refunds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    paymentId: uuid("payment_id")
      .notNull()
      .references(() => feePayments.id, { onDelete: "restrict" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    reason: text("reason").notNull(),
    method: text("method").notNull().default("cash"),
    reference: text("reference").notNull().default(""),
    status: text("status").notNull().default("pending"),
    receiptNo: text("receipt_no").notNull(),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("fee_refund_receipt").on(table.tenantId, table.receiptNo)],
);

export const feeInstallmentPlans = pgTable("fee_installment_plans", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
  splits: integer("splits").notNull().default(12),
  dueDay: integer("due_day").notNull().default(10),
  active: boolean("active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const feeInvoiceItems = pgTable("fee_invoice_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  invoiceId: uuid("invoice_id")
    .notNull()
    .references(() => feeInvoices.id, { onDelete: "cascade" }),
  categoryId: uuid("category_id").references(() => feeCategories.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
});

export const salaryPayments = pgTable(
  "salary_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    statementEntryId: uuid("statement_entry_id").references(() => statementEntries.id, { onDelete: "set null" }),
    salaryMonth: text("salary_month").notNull(),
    paidOn: date("paid_on").notNull(),
    fixedSalary: numeric("fixed_salary", { precision: 12, scale: 2 }).notNull(),
    bonus: numeric("bonus", { precision: 12, scale: 2 }).notNull().default("0"),
    deduction: numeric("deduction", { precision: 12, scale: 2 }).notNull().default("0"),
    net: numeric("net", { precision: 12, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("salary_employee_month").on(table.tenantId, table.employeeId, table.salaryMonth)],
);

export const attendanceStatus = pgEnum("attendance_status", ["present", "leave", "absent", "late", "half_day", "holiday"]);

export const attendanceSource = pgEnum("attendance_source", ["manual", "rfid"]);

export const attendanceRecords = pgTable(
  "attendance_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }),
    attendanceDate: date("attendance_date").notNull(),
    status: attendanceStatus("status").notNull(),
    source: attendanceSource("source").notNull().default("manual"),
    markedTime: text("marked_time").notNull().default("-"),
    note: text("note").notNull().default(""),
    outTime: text("out_time"),
    editedManually: boolean("edited_manually").notNull().default(false),
    editedByName: text("edited_by_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("attendance_student_day").on(table.tenantId, table.studentId, table.attendanceDate),
    uniqueIndex("attendance_employee_day").on(table.tenantId, table.employeeId, table.attendanceDate),
  ],
);

export const subjectAttendanceRecords = pgTable(
  "subject_attendance_records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    catalogId: uuid("catalog_id")
      .notNull()
      .references(() => subjectCatalog.id, { onDelete: "cascade" }),
    attendanceDate: date("attendance_date").notNull(),
    status: attendanceStatus("status").notNull(),
    note: text("note").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("subject_attendance_once").on(table.tenantId, table.studentId, table.catalogId, table.attendanceDate)],
);

export const readerLocation = pgEnum("reader_location", ["campus", "gate", "building", "room", "bus"]);
export const readerDirection = pgEnum("reader_direction", ["in", "out", "both"]);
export const readerStatus = pgEnum("reader_status", ["active", "disabled"]);
export const cardStatus = pgEnum("card_status", ["active", "lost", "blocked", "spare"]);

export const rfidSettings = pgTable("rfid_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  dayStart: text("day_start").notNull().default("09:00"),
  cutoffMinutes: integer("cutoff_minutes").notNull().default(15),
  notifyParents: boolean("notify_parents").notNull().default(false),
});

export const rfidReaders = pgTable(
  "rfid_readers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    serial: text("serial").notNull(),
    secretHash: text("secret_hash").notNull(),
    location: readerLocation("location").notNull(),
    direction: readerDirection("direction").notNull(),
    status: readerStatus("status").notNull().default("active"),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("reader_serial_once").on(table.serial)],
);

export const rfidCards = pgTable(
  "rfid_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    uid: text("uid").notNull(),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
    employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
    status: cardStatus("status").notNull().default("spare"),
    issuedOn: date("issued_on"),
    returnedOn: date("returned_on"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("card_uid_once").on(table.tenantId, table.uid)],
);

export const rfidTaps = pgTable("rfid_taps", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  readerId: uuid("reader_id")
    .notNull()
    .references(() => rfidReaders.id, { onDelete: "cascade" }),
  cardId: uuid("card_id").references(() => rfidCards.id, { onDelete: "set null" }),
  uid: text("uid").notNull(),
  tappedAt: timestamp("tapped_at", { withTimezone: true }).notNull(),
  direction: text("direction").notNull(),
  result: text("result").notNull(),
  personName: text("person_name"),
});

export const gradingSettings = pgTable("grading_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  weakBelow: numeric("weak_below", { precision: 5, scale: 2 }).notNull().default("60"),
  strongFrom: numeric("strong_from", { precision: 5, scale: 2 }).notNull().default("80"),
  overallFailAt: numeric("overall_fail_at", { precision: 5, scale: 2 }).notNull().default("32"),
  subjectFailAt: numeric("subject_fail_at", { precision: 5, scale: 2 }).notNull().default("32"),
  failSubjectCount: integer("fail_subject_count").notNull().default(1),
  bands: jsonb("bands").$type<Array<{ grade: string; lower: number; upper: number; pass: boolean }>>(),
});

export const homework = pgTable("homework", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  homeworkDate: date("homework_date").notNull(),
  submissionDate: date("submission_date").notNull(),
  evaluationDate: date("evaluation_date"),
  marks: integer("marks").notNull().default(0),
  classId: uuid("class_id")
    .notNull()
    .references(() => classes.id, { onDelete: "cascade" }),
  sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
  subjectId: uuid("subject_id")
    .notNull()
    .references(() => subjects.id, { onDelete: "cascade" }),
  setByEmployeeId: uuid("set_by_employee_id").references(() => employees.id, { onDelete: "set null" }),
  detail: text("detail").notNull(),
  attachmentName: text("attachment_name"),
  attachmentData: text("attachment_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studyMaterials = pgTable(
  "study_materials",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    sourceUrl: text("source_url"),
    fileName: text("file_name"),
    fileData: text("file_data"),
    availableFor: text("available_for").notNull().default("admin"),
    postedDate: date("posted_date").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("study_materials_kind_idx").on(table.tenantId, table.kind)],
);

export const classLessons = pgTable(
  "class_lessons",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("class_lessons_once").on(table.tenantId, table.classId, table.subjectId, table.name),
    index("class_lessons_class_idx").on(table.tenantId, table.classId, table.subjectId),
  ],
);

export const classTopics = pgTable(
  "class_topics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => classLessons.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    status: text("status").notNull().default("incomplete"),
    completedDate: date("completed_date"),
    teacherId: uuid("teacher_id").references(() => employees.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("class_topics_once").on(table.tenantId, table.lessonId, table.sectionId, table.name),
    index("class_topics_lesson_idx").on(table.tenantId, table.lessonId),
  ],
);

export const lessonPlans = pgTable(
  "lesson_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    lessonId: uuid("lesson_id")
      .notNull()
      .references(() => classLessons.id, { onDelete: "cascade" }),
    planDate: date("plan_date").notNull(),
    lecture: text("lecture"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("lesson_plans_teacher_idx").on(table.tenantId, table.teacherId, table.planDate)],
);

export const lessonPlanTopics = pgTable(
  "lesson_plan_topics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => lessonPlans.id, { onDelete: "cascade" }),
    topicId: uuid("topic_id")
      .notNull()
      .references(() => classTopics.id, { onDelete: "cascade" }),
  },
  (table) => [uniqueIndex("lesson_plan_topic_once").on(table.planId, table.topicId)],
);

export const exams = pgTable(
  "exams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    startDate: date("start_date").notNull(),
    endDate: date("end_date").notNull(),
    status: text("status").notNull().default("published"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("exams_tenant_name_unique").on(table.tenantId, table.name)],
);

export const examTypes = pgTable(
  "exam_types",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    averagePassing: boolean("average_passing").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("exam_type_name").on(table.tenantId, table.name)],
);

export const examSetups = pgTable(
  "exam_setups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    typeId: uuid("type_id")
      .notNull()
      .references(() => examTypes.id, { onDelete: "restrict" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    examMark: numeric("exam_mark", { precision: 8, scale: 2 }).notNull().default("0"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("exam_setup_once").on(table.tenantId, table.typeId, table.classId, table.sectionId, table.subjectId)],
);

export const examMarkDistributions = pgTable("exam_mark_distributions", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  setupId: uuid("setup_id")
    .notNull()
    .references(() => examSetups.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  marks: numeric("marks", { precision: 8, scale: 2 }).notNull().default("0"),
  sortOrder: integer("sort_order").notNull().default(0),
});

export const examSchedules = pgTable(
  "exam_schedules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    typeId: uuid("type_id")
      .notNull()
      .references(() => examTypes.id, { onDelete: "restrict" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    examDate: date("exam_date"),
    startsAt: text("starts_at"),
    endsAt: text("ends_at"),
    room: text("room"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("exam_schedule_once").on(table.tenantId, table.typeId, table.classId, table.sectionId, table.subjectId)],
);

export const examAttendances = pgTable(
  "exam_attendances",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    typeId: uuid("type_id")
      .notNull()
      .references(() => examTypes.id, { onDelete: "restrict" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("present"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("exam_attendance_once").on(table.tenantId, table.typeId, table.classId, table.sectionId, table.subjectId, table.studentId)],
);

export const examRegisterMarks = pgTable(
  "exam_register_marks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    typeId: uuid("type_id")
      .notNull()
      .references(() => examTypes.id, { onDelete: "restrict" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    obtained: numeric("obtained", { precision: 8, scale: 2 }).notNull().default("0"),
    parts: jsonb("parts").$type<Record<string, string>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("exam_register_mark_once").on(table.tenantId, table.typeId, table.classId, table.sectionId, table.subjectId, table.studentId)],
);

export const examGrades = pgTable(
  "exam_grades",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    gpa: numeric("gpa", { precision: 8, scale: 2 }).notNull().default("0"),
    percentFrom: numeric("percent_from", { precision: 8, scale: 2 }).notNull().default("0"),
    percentTo: numeric("percent_to", { precision: 8, scale: 2 }).notNull().default("0"),
    gpaFrom: numeric("gpa_from", { precision: 8, scale: 2 }).notNull().default("0"),
    gpaTo: numeric("gpa_to", { precision: 8, scale: 2 }).notNull().default("0"),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("exam_grade_name").on(table.tenantId, table.name)],
);

export const examQuestionGroups = pgTable(
  "exam_question_groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("exam_question_group_name").on(table.tenantId, table.name)],
);

export const examQuestionBank = pgTable(
  "exam_question_bank",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => examQuestionGroups.id, { onDelete: "cascade" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
    questionType: text("question_type").notNull().default("Multiple Choice"),
    question: text("question").notNull(),
    marks: integer("marks").notNull().default(1),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

export const onlineExams = pgTable(
  "online_exams",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "restrict" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    examDate: date("exam_date").notNull(),
    endDate: date("end_date").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    durationMinutes: integer("duration_minutes").notNull().default(30),
    minimumPercentage: numeric("minimum_percentage", { precision: 5, scale: 2 }).notNull().default("0"),
    instruction: text("instruction").notNull().default(""),
    autoMarkRegister: boolean("auto_mark_register").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("online_exam_name").on(table.tenantId, table.name)],
);

export const admissionLetters = pgTable(
  "admission_letters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    serialNo: integer("serial_no").notNull(),
    lastPrintedAt: timestamp("last_printed_at", { withTimezone: true }).notNull().defaultNow(),
    lastPrintedBy: uuid("last_printed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("admission_letters_student_unique").on(table.tenantId, table.studentId),
    uniqueIndex("admission_letters_serial_unique").on(table.tenantId, table.serialNo),
    index("admission_letters_tenant_idx").on(table.tenantId),
  ],
);

export const jobLetters = pgTable(
  "job_letters",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    serialNo: integer("serial_no").notNull(),
    lastPrintedAt: timestamp("last_printed_at", { withTimezone: true }).notNull().defaultNow(),
    lastPrintedBy: uuid("last_printed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("job_letters_employee_unique").on(table.tenantId, table.employeeId),
    uniqueIndex("job_letters_serial_unique").on(table.tenantId, table.serialNo),
    index("job_letters_tenant_idx").on(table.tenantId),
  ],
);

export const resultCardRuns = pgTable("result_card_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  examId: uuid("exam_id")
    .notNull()
    .references(() => exams.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  mode: text("mode").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const examSubjects = pgTable(
  "exam_subjects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    totalMarks: integer("total_marks"),
    examDate: date("exam_date"),
    startsAt: text("starts_at"),
  },
  (table) => [uniqueIndex("exam_subject_once").on(table.examId, table.subjectId)],
);

export const examMarks = pgTable(
  "exam_marks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    examId: uuid("exam_id")
      .notNull()
      .references(() => exams.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    obtained: numeric("obtained", { precision: 7, scale: 2 }).notNull(),
  },
  (table) => [uniqueIndex("exam_mark_once").on(table.examId, table.studentId, table.subjectId)],
);

export const classTests = pgTable(
  "class_tests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    testDate: date("test_date").notNull(),
    totalMarks: numeric("total_marks", { precision: 7, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("class_test_once").on(table.tenantId, table.classId, table.subjectId, table.testDate)],
);

export const classTestMarks = pgTable(
  "class_test_marks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    testId: uuid("test_id")
      .notNull()
      .references(() => classTests.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    obtained: numeric("obtained", { precision: 7, scale: 2 }).notNull(),
  },
  (table) => [uniqueIndex("class_test_mark_once").on(table.testId, table.studentId)],
);

export const certificateTemplates = pgTable(
  "certificate_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    body: text("body").notNull(),
    conduct: text("conduct").notNull(),
    duesNote: text("dues_note").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("certificate_template_name").on(table.tenantId, table.name)],
);

export const certificates = pgTable("certificates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  template: text("template").notNull().default("leave"),
  recipientType: text("recipient_type").notNull(),
  studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }),
  reason: text("reason").notNull(),
  certificateDate: date("certificate_date").notNull(),
  conduct: text("conduct").notNull(),
  duesNote: text("dues_note").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const chatAudience = pgEnum("chat_audience", [
  "all_students",
  "all_employees",
  "all_teachers",
  "class",
  "student",
  "employee",
]);

export const chats = pgTable("chats", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  audience: chatAudience("audience").notNull(),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
  studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }),
  employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  archivedAt: timestamp("archived_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const chatMessages = pgTable("chat_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  chatId: uuid("chat_id")
    .notNull()
    .references(() => chats.id, { onDelete: "cascade" }),
  senderUserId: uuid("sender_user_id").references(() => users.id, { onDelete: "set null" }),
  senderName: text("sender_name").notNull(),
  body: text("body").notNull().default(""),
  attachmentName: text("attachment_name"),
  attachmentData: text("attachment_data"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const chatReads = pgTable(
  "chat_reads",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    chatId: uuid("chat_id")
      .notNull()
      .references(() => chats.id, { onDelete: "cascade" }),
    lastReadAt: timestamp("last_read_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("chat_read_once").on(table.userId, table.chatId)],
);

export const meetings = pgTable(
  "meetings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    hostUserId: uuid("host_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    meetingCode: text("meeting_code").notNull(),
    audience: chatAudience("audience").notNull(),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "set null" }),
    employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "set null" }),
    duration: text("duration").notNull(),
    message: text("message").notNull().default(""),
    scheduled: boolean("scheduled").notNull().default(false),
    meetingDate: date("meeting_date"),
    startTime: text("start_time"),
    active: boolean("active").notNull().default(true),
    noticeMessageId: uuid("notice_message_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("meeting_code_once").on(table.tenantId, table.meetingCode)],
);

export const smsAccounts = pgTable("sms_accounts", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  balance: integer("balance").notNull().default(100),
  pairingTokenHash: text("pairing_token_hash"),
  pairingExpiresAt: timestamp("pairing_expires_at", { withTimezone: true }),
  pairedAt: timestamp("paired_at", { withTimezone: true }),
  handsetName: text("handset_name"),
});

export const smsTemplates = pgTable("sms_templates", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  body: text("body").notNull(),
});

export const smsOptOuts = pgTable(
  "sms_opt_outs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    phone: text("phone").notNull(),
  },
  (table) => [uniqueIndex("sms_opt_out_once").on(table.tenantId, table.phone)],
);

export const periods = pgTable("periods", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  startsAt: text("starts_at").notNull(),
  endsAt: text("ends_at").notNull(),
  sortOrder: integer("sort_order").notNull().default(1),
  kind: text("kind").notNull().default("teaching"),
  status: text("status").notNull().default("active"),
});

export const rooms = pgTable(
  "rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    roomType: text("room_type").notNull().default("classroom"),
    capacity: integer("capacity").notNull().default(0),
    building: text("building").notNull().default(""),
    status: text("status").notNull().default("active"),
  },
  (table) => [uniqueIndex("room_name_once").on(table.tenantId, table.name)],
);

export const timetableSettings = pgTable("timetable_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  weekdays: jsonb("weekdays").$type<string[]>().notNull().default(["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const timetablePlans = pgTable(
  "timetable_plans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    status: text("status").notNull().default("draft"),
    payload: jsonb("payload").$type<Array<{
      weekday: string;
      periodId: string;
      roomId: string;
      subjectId: string;
      teacherId: string;
    }>>().notNull().default([]),
    warnings: jsonb("warnings").$type<string[]>().notNull().default([]),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
  },
  (table) => [index("timetable_plans_class_idx").on(table.tenantId, table.classId)],
);

export const teacherAvailability = pgTable(
  "teacher_availability",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
    weekday: text("weekday").notNull(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => periods.id, { onDelete: "cascade" }),
    available: boolean("available").notNull().default(true),
  },
  (table) => [uniqueIndex("teacher_availability_once").on(table.tenantId, table.teacherId, table.weekday, table.periodId)],
);

export const timetableSlots = pgTable(
  "timetable_slots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    weekday: text("weekday").notNull(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => periods.id, { onDelete: "cascade" }),
    roomId: uuid("room_id")
      .notNull()
      .references(() => rooms.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "cascade" }),
    subjectId: uuid("subject_id")
      .notNull()
      .references(() => subjects.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => employees.id, { onDelete: "cascade" }),
  },
  (table) => [
    uniqueIndex("timetable_room_once").on(table.tenantId, table.weekday, table.periodId, table.roomId),
    uniqueIndex("timetable_class_section_once").on(table.tenantId, table.weekday, table.periodId, table.classId, table.sectionId),
    uniqueIndex("timetable_teacher_once").on(table.tenantId, table.weekday, table.periodId, table.teacherId),
  ],
);

export const timetableSubstitutions = pgTable(
  "timetable_substitutions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    slotId: uuid("slot_id")
      .notNull()
      .references(() => timetableSlots.id, { onDelete: "cascade" }),
    absentTeacherId: uuid("absent_teacher_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    replacementTeacherId: uuid("replacement_teacher_id")
      .notNull()
      .references(() => employees.id, { onDelete: "restrict" }),
    onDate: date("on_date").notNull(),
    reason: text("reason").notNull().default(""),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("timetable_sub_once").on(table.tenantId, table.slotId, table.onDate),
    index("timetable_sub_date_idx").on(table.tenantId, table.onDate),
  ],
);

export const behaviourDomain = pgEnum("behaviour_domain", ["affective", "psychomotor"]);

export const behaviourRatings = pgTable(
  "behaviour_ratings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    domain: behaviourDomain("domain").notNull(),
    trait: text("trait").notNull(),
    rating: integer("rating").notNull(),
  },
  (table) => [uniqueIndex("behaviour_trait_once").on(table.tenantId, table.studentId, table.trait)],
);

export const observations = pgTable("observations", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  note: text("note").notNull(),
  observedOn: date("observed_on").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const productCategories = pgTable("product_categories", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
});

export const productTaxes = pgTable("product_taxes", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  percent: numeric("percent", { precision: 5, scale: 2 }).notNull(),
});

export const products = pgTable("products", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  categoryId: uuid("category_id")
    .notNull()
    .references(() => productCategories.id, { onDelete: "restrict" }),
  taxId: uuid("tax_id").references(() => productTaxes.id, { onDelete: "set null" }),
  name: text("name").notNull(),
  price: numeric("price", { precision: 12, scale: 2 }).notNull(),
  stock: integer("stock").notNull().default(0),
});

export const storeOrders = pgTable("store_orders", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  statementEntryId: uuid("statement_entry_id").references(() => statementEntries.id, { onDelete: "set null" }),
  soldOn: date("sold_on").notNull(),
  total: numeric("total", { precision: 12, scale: 2 }).notNull(),
  tax: numeric("tax", { precision: 12, scale: 2 }).notNull().default("0"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const storeOrderLines = pgTable("store_order_lines", {
  id: uuid("id").primaryKey().defaultRandom(),
  orderId: uuid("order_id")
    .notNull()
    .references(() => storeOrders.id, { onDelete: "cascade" }),
  productId: uuid("product_id")
    .notNull()
    .references(() => products.id, { onDelete: "restrict" }),
  quantity: integer("quantity").notNull(),
  unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(),
  taxPercent: numeric("tax_percent", { precision: 5, scale: 2 }).notNull().default("0"),
  lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(),
});

export const smsMessages = pgTable("sms_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  phone: text("phone").notNull(),
  body: text("body").notNull(),
  kind: text("kind").notNull(),
  status: text("status").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const vehicleType = pgEnum("vehicle_type", ["bus", "van", "other"]);
export const vehicleStatus = pgEnum("vehicle_status", ["active", "inactive"]);
export const tripStatus = pgEnum("trip_status", ["scheduled", "running", "completed", "cancelled"]);

export const gpsSettings = pgTable("gps_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  speedLimitKmh: integer("speed_limit_kmh").notNull().default(50),
  corridorMetres: integer("corridor_metres").notNull().default(150),
  retentionDays: integer("retention_days").notNull().default(90),
  notifySms: boolean("notify_sms").notNull().default(false),
});

export const vehicles = pgTable(
  "vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    plate: text("plate").notNull(),
    type: vehicleType("type").notNull(),
    capacity: integer("capacity").notNull(),
    trackerId: text("tracker_id"),
    yearMade: integer("year_made"),
    note: text("note"),
    licenseNumber: text("license_number"),
    driverId: uuid("driver_id").references(() => employees.id, { onDelete: "set null" }),
    status: vehicleStatus("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("vehicle_plate_once").on(table.tenantId, table.plate), uniqueIndex("vehicle_tracker_once").on(table.trackerId)],
);

export const routes = pgTable(
  "routes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    fare: numeric("fare", { precision: 12, scale: 2 }).notNull().default("0"),
    vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "set null" }),
    driverId: uuid("driver_id").references(() => employees.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("routes_tenant_name").on(table.tenantId, table.name),
    uniqueIndex("routes_tenant_vehicle").on(table.tenantId, table.vehicleId),
  ],
);

export const routeStops = pgTable("route_stops", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  routeId: uuid("route_id")
    .notNull()
    .references(() => routes.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  radiusMetres: integer("radius_metres").notNull().default(80),
  sortOrder: integer("sort_order").notNull(),
});

export const routeAssignments = pgTable(
  "route_assignments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    routeId: uuid("route_id")
      .notNull()
      .references(() => routes.id, { onDelete: "cascade" }),
    stopId: uuid("stop_id")
      .notNull()
      .references(() => routeStops.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
  },
  (table) => [uniqueIndex("route_student_once").on(table.tenantId, table.studentId)],
);

export const trips = pgTable("trips", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  routeId: uuid("route_id")
    .notNull()
    .references(() => routes.id, { onDelete: "cascade" }),
  vehicleId: uuid("vehicle_id")
    .notNull()
    .references(() => vehicles.id, { onDelete: "cascade" }),
  driverId: uuid("driver_id").references(() => employees.id, { onDelete: "set null" }),
  tripDate: date("trip_date").notNull(),
  plannedStart: text("planned_start").notNull(),
  status: tripStatus("status").notNull().default("scheduled"),
  startedAt: timestamp("started_at", { withTimezone: true }),
  endedAt: timestamp("ended_at", { withTimezone: true }),
});

export const locationPoints = pgTable("location_points", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  vehicleId: uuid("vehicle_id")
    .notNull()
    .references(() => vehicles.id, { onDelete: "cascade" }),
  tripId: uuid("trip_id").references(() => trips.id, { onDelete: "set null" }),
  latitude: doublePrecision("latitude").notNull(),
  longitude: doublePrecision("longitude").notNull(),
  speed: doublePrecision("speed"),
  heading: integer("heading"),
  accuracy: integer("accuracy"),
  deviceTime: timestamp("device_time", { withTimezone: true }).notNull(),
  receivedAt: timestamp("received_at", { withTimezone: true }).notNull().defaultNow(),
});

export const gpsAlerts = pgTable("gps_alerts", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  vehicleId: uuid("vehicle_id").references(() => vehicles.id, { onDelete: "cascade" }),
  tripId: uuid("trip_id").references(() => trips.id, { onDelete: "set null" }),
  kind: text("kind").notNull(),
  message: text("message").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studentListSettings = pgTable("student_list_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  hiddenColumns: jsonb("hidden_columns").$type<string[]>().notNull().default([]),
  pageSize: integer("page_size").notNull().default(10),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studentListPrints = pgTable(
  "student_list_prints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    rowCount: integer("row_count").notNull().default(0),
    printedBy: uuid("printed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("student_list_prints_tenant_idx").on(table.tenantId, table.createdAt)],
);

export const admissionFormSettings = pgTable("admission_form_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  hiddenFields: jsonb("hidden_fields").$type<string[]>().notNull().default([]),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const admissionQueries = pgTable(
  "admission_queries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    phone: text("phone"),
    email: text("email"),
    address: text("address"),
    description: text("description"),
    queryDate: date("query_date").notNull(),
    nextFollowUpDate: date("next_follow_up_date").notNull(),
    lastFollowUpDate: date("last_follow_up_date"),
    assignedEmployeeId: uuid("assigned_employee_id").references(() => employees.id, { onDelete: "set null" }),
    reference: text("reference").notNull(),
    source: text("source").notNull(),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    className: text("class_name"),
    childCount: integer("child_count").notNull().default(1),
    status: text("status").notNull().default("open"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("admission_queries_tenant_idx").on(table.tenantId, table.queryDate)],
);

export const visitorBook = pgTable(
  "visitor_book",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    purpose: text("purpose").notNull(),
    name: text("name").notNull(),
    phone: text("phone"),
    idNumber: text("id_number").notNull(),
    personCount: integer("person_count").notNull().default(1),
    visitDate: date("visit_date").notNull(),
    inTime: text("in_time").notNull(),
    outTime: text("out_time").notNull(),
    fileName: text("file_name"),
    fileData: text("file_data"),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdByName: text("created_by_name"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("visitor_book_tenant_idx").on(table.tenantId, table.visitDate)],
);

export const officeComplaints = pgTable(
  "office_complaints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    complaintBy: text("complaint_by").notNull(),
    complaintType: text("complaint_type").notNull(),
    source: text("source").notNull(),
    phone: text("phone"),
    complaintDate: date("complaint_date"),
    actionsTaken: text("actions_taken"),
    assigned: text("assigned"),
    description: text("description"),
    fileName: text("file_name"),
    fileData: text("file_data"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("office_complaints_tenant_idx").on(table.tenantId, table.complaintDate)],
);

export const officePostalReceive = pgTable(
  "office_postal_receive",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    fromTitle: text("from_title").notNull(),
    referenceNo: text("reference_no").notNull(),
    address: text("address").notNull(),
    note: text("note"),
    toTitle: text("to_title").notNull(),
    receiveDate: date("receive_date"),
    fileName: text("file_name"),
    fileData: text("file_data"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("office_postal_receive_tenant_idx").on(table.tenantId, table.receiveDate)],
);

export const officePostalDispatch = pgTable(
  "office_postal_dispatch",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    toTitle: text("to_title").notNull(),
    referenceNo: text("reference_no").notNull(),
    address: text("address").notNull(),
    note: text("note").notNull(),
    fromTitle: text("from_title").notNull(),
    dispatchDate: date("dispatch_date"),
    fileName: text("file_name"),
    fileData: text("file_data"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("office_postal_dispatch_tenant_idx").on(table.tenantId, table.dispatchDate)],
);

export const officePhoneCalls = pgTable(
  "office_phone_calls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name"),
    phone: text("phone").notNull(),
    callDate: date("call_date"),
    followUpDate: date("follow_up_date"),
    duration: text("duration"),
    description: text("description"),
    callType: text("call_type").notNull().default("Incoming"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("office_phone_calls_tenant_idx").on(table.tenantId, table.callDate)],
);

export const officeAdminSetups = pgTable(
  "office_admin_setups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("office_admin_setups_tenant_idx").on(table.tenantId, table.type)],
);

export const officeIdCards = pgTable(
  "office_id_cards",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    role: text("role").notNull().default("Student"),
    layout: text("layout").notNull().default("Vertical"),
    pageWidthMm: text("page_width_mm"),
    pageHeightMm: text("page_height_mm"),
    photoStyle: text("photo_style").notNull().default("Circle"),
    photoWidthMm: text("photo_width_mm"),
    photoHeightMm: text("photo_height_mm"),
    topSpaceMm: text("top_space_mm"),
    bottomSpaceMm: text("bottom_space_mm"),
    leftSpaceMm: text("left_space_mm"),
    rightSpaceMm: text("right_space_mm"),
    backgroundImage: text("background_image"),
    profileImage: text("profile_image"),
    logoImage: text("logo_image"),
    signatureImage: text("signature_image"),
    showAdmissionNo: boolean("show_admission_no").notNull().default(true),
    showName: boolean("show_name").notNull().default(true),
    showClass: boolean("show_class").notNull().default(true),
    showFatherName: boolean("show_father_name").notNull().default(true),
    showMotherName: boolean("show_mother_name").notNull().default(true),
    showAddress: boolean("show_address").notNull().default(true),
    showDob: boolean("show_dob").notNull().default(true),
    showBloodGroup: boolean("show_blood_group").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("office_id_cards_tenant_idx").on(table.tenantId)],
);

export const officeIdCardPrints = pgTable(
  "office_id_card_prints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    cardId: uuid("card_id")
      .notNull()
      .references(() => officeIdCards.id, { onDelete: "cascade" }),
    role: text("role").notNull(),
    gridGapPx: integer("grid_gap_px").notNull().default(0),
    personCount: integer("person_count").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("office_id_card_prints_tenant_idx").on(table.tenantId, table.createdAt)],
);

export const officeContentTypes = pgTable(
  "office_content_types",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("office_content_types_name").on(table.tenantId, table.name),
    index("office_content_types_tenant_idx").on(table.tenantId, table.name),
  ],
);

export const officeContents = pgTable(
  "office_contents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    contentTypeId: uuid("content_type_id")
      .notNull()
      .references(() => officeContentTypes.id, { onDelete: "restrict" }),
    youtubeUrl: text("youtube_url"),
    fileName: text("file_name"),
    fileData: text("file_data"),
    fileSize: integer("file_size"),
    shareToken: uuid("share_token").notNull().defaultRandom(),
    uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    uploadedByName: text("uploaded_by_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("office_contents_share_token").on(table.shareToken),
    index("office_contents_kind_idx").on(table.tenantId, table.kind, table.createdAt),
  ],
);

export const officeSharedContents = pgTable(
  "office_shared_contents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "restrict" }),
    shareDate: date("share_date").notNull(),
    validUpto: date("valid_upto").notNull(),
    description: text("description"),
    contentId: uuid("content_id").references(() => officeContents.id, { onDelete: "set null" }),
    sharedById: uuid("shared_by_id").references(() => users.id, { onDelete: "set null" }),
    sharedByName: text("shared_by_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("office_shared_contents_tenant_idx").on(table.tenantId, table.shareDate)],
);

export const officeVideos = pgTable(
  "office_videos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    sectionId: uuid("section_id")
      .notNull()
      .references(() => academicSections.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    videoLink: text("video_link").notNull(),
    description: text("description"),
    uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    uploadedByName: text("uploaded_by_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("office_videos_tenant_idx").on(table.tenantId, table.createdAt)],
);

export const lmsCourseCategories = pgTable(
  "lms_course_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    parentId: uuid("parent_id"),
    position: integer("position").notNull().default(0),
    status: text("status").notNull().default("active"),
    icon: text("icon"),
    thumbnail: text("thumbnail"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("lms_course_categories_name").on(table.tenantId, table.name)],
);

export const lmsCourseLevels = pgTable(
  "lms_course_levels",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    status: text("status").notNull().default("active"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("lms_course_levels_name").on(table.tenantId, table.name)],
);

export const lmsVimeoSettings = pgTable("lms_vimeo_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  sameApiForAll: boolean("same_api_for_all").notNull().default(true),
  clientId: text("client_id"),
  clientSecret: text("client_secret"),
  accessToken: text("access_token"),
  uploadType: text("upload_type").notNull().default("direct"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lmsSettings = pgTable("lms_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  adminCommission: numeric("admin_commission", { precision: 6, scale: 2 }).notNull().default("30"),
  teacherCommission: numeric("teacher_commission", { precision: 6, scale: 2 }).notNull().default("70"),
  showReview: boolean("show_review").notNull().default(false),
  showInstructorReview: boolean("show_instructor_review").notNull().default(true),
  showQa: boolean("show_qa").notNull().default(true),
  lmsCheckout: boolean("lms_checkout").notNull().default(true),
  payLater: boolean("pay_later").notNull().default(false),
  payLaterDueDay: integer("pay_later_due_day").notNull().default(10),
  payLaterMessage: text("pay_later_message").notNull().default("Hello Your Payment Will Be Adds Into Fees"),
  hosts: jsonb("hosts").$type<string[]>().notNull().default([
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
  ]),
  showInstructorEnrolled: boolean("show_instructor_enrolled").notNull().default(true),
  autoApproveCourse: boolean("auto_approve_course").notNull().default(false),
  showInstructorCourses: boolean("show_instructor_courses").notNull().default(true),
  lessonCompleteManually: boolean("lesson_complete_manually").notNull().default(false),
  videoSeekBar: boolean("video_seek_bar").notNull().default(false),
  youtubeDefaultPlayer: boolean("youtube_default_player").notNull().default(false),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const lmsCourseSubcategories = pgTable(
  "lms_course_subcategories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => lmsCourseCategories.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("lms_course_subcategories_name").on(table.categoryId, table.name)],
);

export const lmsCourses = pgTable(
  "lms_courses",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    categoryId: uuid("category_id")
      .notNull()
      .references(() => lmsCourseCategories.id, { onDelete: "restrict" }),
    subcategoryId: uuid("subcategory_id").references(() => lmsCourseSubcategories.id, { onDelete: "set null" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
    subjectId: uuid("subject_id").references(() => subjects.id, { onDelete: "set null" }),
    dripContent: boolean("drip_content").notNull().default(false),
    assistantTeacherId: uuid("assistant_teacher_id").references(() => employees.id, { onDelete: "set null" }),
    prerequisites: text("prerequisites"),
    overview: text("overview"),
    description: text("description"),
    modeOfDelivery: text("mode_of_delivery").notNull().default("online"),
    level: text("level"),
    completeSequence: boolean("complete_sequence").notNull().default(false),
    viewScope: text("view_scope").notNull().default("public"),
    durationMinutes: integer("duration_minutes"),
    certificateTemplateId: uuid("certificate_template_id").references(() => certificateTemplates.id, { onDelete: "set null" }),
    previewImage: text("preview_image"),
    isFree: boolean("is_free").notNull().default(false),
    price: numeric("price", { precision: 12, scale: 2 }).notNull().default("0"),
    discountPrice: numeric("discount_price", { precision: 12, scale: 2 }),
    relatedCourseId: uuid("related_course_id"),
    metaKeywords: text("meta_keywords"),
    metaDescription: text("meta_description"),
    published: boolean("published").notNull().default(true),
    chapterCount: integer("chapter_count").notNull().default(0),
    lessonCount: integer("lesson_count").notNull().default(0),
    instructorId: uuid("instructor_id").references(() => employees.id, { onDelete: "set null" }),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdByName: text("created_by_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("lms_courses_tenant_idx").on(table.tenantId, table.createdAt)],
);

export const lmsCourseEnrolls = pgTable(
  "lms_course_enrolls",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    courseId: uuid("course_id")
      .notNull()
      .references(() => lmsCourses.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    instructorId: uuid("instructor_id").references(() => employees.id, { onDelete: "set null" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
    paidAmount: numeric("paid_amount", { precision: 12, scale: 2 }).notNull().default("0"),
    details: text("details"),
    paymentMethod: text("payment_method").notNull().default("cash"),
    purchaseDate: timestamp("purchase_date", { withTimezone: true }).notNull().defaultNow(),
    isFree: boolean("is_free").notNull().default(false),
    status: text("status").notNull().default("approved"),
    dueDate: timestamp("due_date", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("lms_course_enrolls_student").on(table.tenantId, table.courseId, table.studentId),
    index("lms_course_enrolls_tenant_idx").on(table.tenantId, table.purchaseDate),
  ],
);

export const lmsPurchaseLogs = pgTable(
  "lms_purchase_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    enrollId: uuid("enroll_id").references(() => lmsCourseEnrolls.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
    sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
    paymentDate: timestamp("payment_date", { withTimezone: true }).notNull().defaultNow(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull().default("0"),
    note: text("note"),
    fileName: text("file_name"),
    fileData: text("file_data"),
    status: text("status").notNull().default("paid"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("lms_purchase_logs_tenant_idx").on(table.tenantId, table.paymentDate)],
);

export const lmsFeeInvoices = pgTable(
  "lms_fee_invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    enrollId: uuid("enroll_id").references(() => lmsCourseEnrolls.id, { onDelete: "set null" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").references(() => lmsCourses.id, { onDelete: "set null" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull().default("0"),
    waiver: numeric("waiver", { precision: 12, scale: 2 }).notNull().default("0"),
    fine: numeric("fine", { precision: 12, scale: 2 }).notNull().default("0"),
    paid: numeric("paid", { precision: 12, scale: 2 }).notNull().default("0"),
    adminShare: numeric("admin_share", { precision: 12, scale: 2 }).notNull().default("0"),
    teacherShare: numeric("teacher_share", { precision: 12, scale: 2 }).notNull().default("0"),
    status: text("status").notNull().default("unpaid"),
    invoiceDate: timestamp("invoice_date", { withTimezone: true }).notNull().defaultNow(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("lms_fee_invoices_tenant_idx").on(table.tenantId, table.invoiceDate)],
);

export const studentPromoteSettings = pgTable("student_promote_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  pageSize: integer("page_size").notNull().default(25),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studentPromotions = pgTable(
  "student_promotions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    fromClassId: uuid("from_class_id").references(() => classes.id, { onDelete: "set null" }),
    toClassId: uuid("to_class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "restrict" }),
    promotedBy: uuid("promoted_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("student_promotions_tenant_idx").on(table.tenantId, table.createdAt)],
);

export const studentLoginSettings = pgTable("student_login_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  hiddenColumns: jsonb("hidden_columns").$type<string[]>().notNull().default([]),
  pageSize: integer("page_size").notNull().default(10),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const idCardSettings = pgTable(
  "id_card_settings",
  {
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("student"),
    style: text("style").notNull().default("default"),
    showBarcode: boolean("show_barcode").notNull().default(true),
    showQr: boolean("show_qr").notNull().default(true),
    showPhoto: boolean("show_photo").notNull().default(true),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.tenantId, table.kind] })],
);

export const idCardPrints = pgTable(
  "id_card_prints",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    kind: text("kind").notNull().default("student"),
    style: text("style").notNull(),
    cardCount: integer("card_count").notNull().default(0),
    printedBy: uuid("printed_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("id_card_prints_tenant_idx").on(table.tenantId, table.createdAt)],
);

export const schoolPreferences = pgTable("school_preferences", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  direction: text("direction").notNull().default("ltr"),
  sidebar: text("sidebar").notNull().default("dark"),
  header: text("header").notNull().default("dark"),
  activeColor: text("active_color").notNull().default("teal"),
  language: text("language").notNull().default("English"),
  studentRules: text("student_rules").notNull().default(""),
  employeeRules: text("employee_rules").notNull().default(""),
  portalLoginUrl: text("portal_login_url").notNull().default(""),
  androidAppUrl: text("android_app_url").notNull().default(""),
  iosAppUrl: text("ios_app_url").notNull().default(""),
});

export const sessions = pgTable("sessions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studentCategories = pgTable(
  "student_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("student_category_name").on(table.tenantId, table.name)],
);

export const studentGroups = pgTable(
  "student_groups",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("student_group_name").on(table.tenantId, table.name)],
);

export const studentGroupMembers = pgTable(
  "student_group_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    groupId: uuid("group_id")
      .notNull()
      .references(() => studentGroups.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
  },
  (table) => [uniqueIndex("student_group_member_once").on(table.groupId, table.studentId)],
);

export const studentExtraClasses = pgTable(
  "student_extra_classes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
  },
  (table) => [uniqueIndex("student_extra_class_once").on(table.studentId, table.classId)],
);

export const studentInfoSettings = pgTable("student_info_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  smsHour: integer("sms_hour").notNull().default(16),
  smsMinute: integer("sms_minute").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const smsSendingTimes = pgTable(
  "sms_sending_times",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    sendTime: text("send_time").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("sms_sending_time_once").on(table.tenantId, table.sendTime)],
);

export const behaviourIncidents = pgTable(
  "behaviour_incidents",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    points: integer("points").notNull().default(0),
    negative: boolean("negative").notNull().default(false),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("behaviour_incident_name").on(table.tenantId, table.name)],
);

export const behaviourSettings = pgTable("behaviour_settings", {
  tenantId: uuid("tenant_id")
    .primaryKey()
    .references(() => tenants.id, { onDelete: "cascade" }),
  studentComment: boolean("student_comment").notNull().default(true),
  parentComment: boolean("parent_comment").notNull().default(true),
  studentView: boolean("student_view").notNull().default(true),
  parentView: boolean("parent_view").notNull().default(true),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const studentIncidents = pgTable("student_incidents", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  incidentId: uuid("incident_id")
    .notNull()
    .references(() => behaviourIncidents.id, { onDelete: "cascade" }),
  studentId: uuid("student_id")
    .notNull()
    .references(() => students.id, { onDelete: "cascade" }),
  classId: uuid("class_id").references(() => classes.id, { onDelete: "set null" }),
  sectionId: uuid("section_id").references(() => academicSections.id, { onDelete: "set null" }),
  note: text("note"),
  studentComment: text("student_comment"),
  parentComment: text("parent_comment"),
  assignedOn: date("assigned_on").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const libraryBookCategories = pgTable(
  "library_book_categories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("library_book_category_name").on(table.tenantId, table.name)],
);

export const libraryBooks = pgTable(
  "library_books",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    categoryId: uuid("category_id").references(() => libraryBookCategories.id, { onDelete: "set null" }),
    subjectId: uuid("subject_id").references(() => subjectCatalog.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    bookNo: text("book_no"),
    isbn: text("isbn"),
    publisher: text("publisher"),
    author: text("author"),
    rackNumber: text("rack_number"),
    copies: integer("copies").notNull().default(1),
    price: numeric("price", { precision: 12, scale: 2 }).notNull().default("0"),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("library_books_tenant_book_no").on(table.tenantId, table.bookNo)],
);

export const libraryMembers = pgTable(
  "library_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    studentId: uuid("student_id").references(() => students.id, { onDelete: "cascade" }),
    employeeId: uuid("employee_id").references(() => employees.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("library_member_student_once").on(table.tenantId, table.studentId), uniqueIndex("library_member_employee_once").on(table.tenantId, table.employeeId)],
);

export const libraryIssues = pgTable("library_issues", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  bookId: uuid("book_id")
    .notNull()
    .references(() => libraryBooks.id, { onDelete: "cascade" }),
  memberId: uuid("member_id")
    .notNull()
    .references(() => libraryMembers.id, { onDelete: "cascade" }),
  issuedOn: date("issued_on").notNull(),
  dueOn: date("due_on"),
  returnedOn: date("returned_on"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const dormitoryTypes = pgTable(
  "dormitory_types",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("dormitory_type_name").on(table.tenantId, table.name)],
);

export const dormitories = pgTable(
  "dormitories",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    typeId: uuid("type_id").references(() => dormitoryTypes.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    address: text("address"),
    intake: integer("intake").notNull().default(0),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("dormitory_name").on(table.tenantId, table.name)],
);

export const dormitoryRooms = pgTable(
  "dormitory_rooms",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    dormitoryId: uuid("dormitory_id")
      .notNull()
      .references(() => dormitories.id, { onDelete: "cascade" }),
    typeId: uuid("type_id").references(() => dormitoryTypes.id, { onDelete: "set null" }),
    name: text("name").notNull(),
    capacity: integer("capacity").notNull().default(1),
    costPerBed: numeric("cost_per_bed", { precision: 12, scale: 2 }).notNull().default("0"),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("dormitory_room_name").on(table.dormitoryId, table.name)],
);

export const supportLoginTokens = pgTable("support_login_tokens", {
  id: uuid("id").primaryKey().defaultRandom(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id, { onDelete: "cascade" }),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
  tokenHash: text("token_hash").notNull().unique(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  usedAt: timestamp("used_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
