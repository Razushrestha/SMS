import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from "@nestjs/common";
import { nepalMobile } from "../common/phone";
import { personName } from "../common/person-name";
import { randomBytes } from "crypto";
import {
  admissionFormSettings,
  attendanceRecords,
  classes,
  employeeFormSettings,
  employees,
  salaryPayments,
  staffDepartments,
  staffDesignations,
  academicSections,
  assignedSubjects,
  classSectionAssignments,
  families,
  familyGuardians,
  familyStatusEvents,
  feePayments,
  idCardPrints,
  idCardSettings,
  institutes,
  libraryBookCategories,
  libraryBooks,
  smsAccounts,
  smsMessages,
  smsOptOuts,
  studentListPrints,
  studentListSettings,
  studentLoginSettings,
  studentPromoteSettings,
  studentPromotions,
  students,
  studentCategories,
  studentOptionalSubjects,
  subjectCatalog,
  subjects,
  type Database,
  type StudentAdmissionExtra,
} from "@nepatronix/db";
import { SQL, and, asc, count, desc, eq, gte, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import QRCode from "qrcode";
import type { AuthUser } from "../auth/current-user.decorator";
import { linkedStudentIds } from "../auth/children";
import { hashPassword, verifyPassword } from "../auth/session";
import { DB } from "../db/db.module";
import { schemaUnavailable, tableReady } from "../common/schema-error";
import { barcodeDataUrl } from "./barcode";
import { familyEffectiveStatus, familyMatchesView, familySearchHay, type FamilyListView, type FamilyManualStatus } from "./family-status";

const STAFF_ROLES = ["principal", "management_staff", "teacher", "accountant", "store_manager", "other"] as const;
const STAFF_ROLE_LABELS: Record<(typeof STAFF_ROLES)[number], string> = {
  principal: "Principal",
  management_staff: "Management Staff",
  teacher: "Teacher",
  accountant: "Accountant",
  store_manager: "Store Manager",
  other: "Other",
};

function withStaffDesignation<T extends { staffRole: string }>(row: T) {
  return { ...row, designation: STAFF_ROLE_LABELS[row.staffRole as (typeof STAFF_ROLES)[number]] ?? row.staffRole };
}

function required(value: unknown, label: string) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new BadRequestException(`${label} is required`);
  }
  return value.trim();
}

const CLASS_NAME_ERROR = "Provided characters are not supported for the field";

function isClassTitle(value: string) {
  const name = value.trim();
  if (!name) return false;
  let hasToken = false;
  for (const ch of name) {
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

function titledName(value: unknown, label: string) {
  const name = required(value, label);
  if (!isClassTitle(name)) {
    throw new BadRequestException(CLASS_NAME_ERROR);
  }
  return name;
}

function className(value: unknown) {
  return titledName(value, "Class name");
}

function optional(value: unknown) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length ? trimmed : null;
}

function calendarDay(value: unknown) {
  if (value == null || value === "") return null;
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return `${value.getUTCFullYear()}-${String(value.getUTCMonth() + 1).padStart(2, "0")}-${String(value.getUTCDate()).padStart(2, "0")}`;
  }
  const match = String(value).match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${match[1]}-${match[2]}-${match[3]}`;
}

function ageInYears(dateOfBirth: unknown, today: string) {
  const born = calendarDay(dateOfBirth);
  if (!born) return null;
  const [year, month, day] = born.split("-").map(Number);
  const [todayYear, todayMonth, todayDay] = today.split("-").map(Number);
  if (!year || !todayYear) return null;
  let age = todayYear - year;
  if (todayMonth < month || (todayMonth === month && todayDay < day)) age -= 1;
  return Number.isFinite(age) && age >= 0 ? age : null;
}

function discountLabel(row: { discountType: string; discountPercent: string; discountAmount: string; discountReason: string }) {
  if (row.discountType === "fixed") {
    const amount = Number(row.discountAmount);
    if (!Number.isFinite(amount)) return "";
    const money = Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
    return `${money}${row.discountReason ? ` ${row.discountReason}` : ""}`.trim();
  }
  const percent = Number(row.discountPercent);
  if (!Number.isFinite(percent)) return "";
  const shown = Number.isInteger(percent) ? String(percent) : String(Math.round(percent * 100) / 100);
  return `${shown}%`;
}

function photo(value: unknown, maxBytes = 100 * 1024 * 1024) {
  if (value === undefined || value === "") return undefined;
  if (value === null) return null;
  if (typeof value !== "string") throw new BadRequestException("Photo must be a JPG, PNG, GIF, or WEBP");
  const match = value.match(/^data:(image\/(?:jpeg|png|gif|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) throw new BadRequestException("Photo must be a JPG, PNG, GIF, or WEBP");
  const bytes = Math.floor((match[2].length * 3) / 4);
  if (bytes > maxBytes) {
    const label = maxBytes >= 1024 * 1024 ? `${Math.round(maxBytes / (1024 * 1024))} MB` : `${Math.round(maxBytes / 1024)} KB`;
    throw new BadRequestException(`Photo must be ${label} or smaller`);
  }
  return value;
}

const MONEY_MAX = 9_999_999_999.99;

function isNumericOverflow(error: unknown) {
  let current: unknown = error;
  for (let i = 0; i < 5 && current; i += 1) {
    if (typeof current !== "object" || !current) break;
    const rec = current as { code?: string; message?: string; cause?: unknown };
    if (rec.code === "22003" || /numeric field overflow/i.test(rec.message ?? "")) return true;
    current = rec.cause;
  }
  return false;
}

function money(value: unknown, label: string, tooMuch = `${label} is too much`) {
  let raw = "";
  if (typeof value === "number") {
    if (!Number.isFinite(value) || value > MONEY_MAX) {
      throw new BadRequestException(tooMuch);
    }
    if (value < 0) {
      throw new BadRequestException(`${label} must be zero or more`);
    }
    raw = value.toFixed(2);
  } else if (typeof value === "string") {
    raw = value.trim().replace(/,/g, "");
  }
  if (!raw) {
    throw new BadRequestException(`${label} must be zero or more`);
  }
  if (/[eE]/.test(raw)) {
    const amount = Number(raw);
    if (!Number.isFinite(amount) || amount > MONEY_MAX) {
      throw new BadRequestException(tooMuch);
    }
    if (amount < 0) {
      throw new BadRequestException(`${label} must be zero or more`);
    }
    raw = amount.toFixed(2);
  }
  if (!/^\d+(?:\.\d{1,2})?$/.test(raw)) {
    throw new BadRequestException(`${label} must be zero or more`);
  }
  if (raw.split(".")[0].length > 10) {
    throw new BadRequestException(tooMuch);
  }
  const amount = Number(raw);
  if (!Number.isFinite(amount) || amount > MONEY_MAX) {
    throw new BadRequestException(tooMuch);
  }
  if (amount < 0) {
    throw new BadRequestException(`${label} must be zero or more`);
  }
  const formatted = (Math.round(amount * 100) / 100).toFixed(2);
  if (/[eE]/.test(formatted) || formatted.split(".")[0].length > 10) {
    throw new BadRequestException(tooMuch);
  }
  return formatted;
}

function isoDate(value: unknown, label: string, requiredField = false) {
  const raw = requiredField ? required(value, label) : optional(value);
  if (!raw) return null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(`${raw}T00:00:00`))) {
    throw new BadRequestException(`${label} must be a valid date`);
  }
  return raw;
}

@Injectable()
export class SchoolService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async summary(tenantId: string) {
    const [employeeCount] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(employees)
      .where(eq(employees.tenantId, tenantId));
    const [classCount] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(classes)
      .where(eq(classes.tenantId, tenantId));
    const [activeStudents] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), eq(students.status, "active")));
    const [inactiveStudents] = await this.db
      .select({ count: sql<number>`count(*)::int` })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), eq(students.status, "inactive")));
    return {
      employees: employeeCount?.count ?? 0,
      classes: classCount?.count ?? 0,
      activeStudents: activeStudents?.count ?? 0,
      inactiveStudents: inactiveStudents?.count ?? 0,
    };
  }

  async staffCards(tenantId: string) {
    const rows = await this.db
      .select({
        id: employees.id,
        staffCode: employees.staffCode,
        name: employees.name,
        phone: employees.phone,
        joiningDate: employees.joiningDate,
        staffRole: employees.staffRole,
        status: employees.status,
        photoUrl: employees.photoUrl,
      })
      .from(employees)
      .where(eq(employees.tenantId, tenantId))
      .orderBy(asc(employees.name));
    return rows.map(withStaffDesignation);
  }

  async employeeReport(tenantId: string) {
    const people = await this.db
      .select({
        id: employees.id,
        name: employees.name,
        phone: employees.phone,
        joiningDate: employees.joiningDate,
        staffRole: employees.staffRole,
        monthlySalary: employees.monthlySalary,
        status: employees.status,
        fatherOrHusband: employees.fatherOrHusband,
        fatherOrHusbandRelation: employees.fatherOrHusbandRelation,
        nationalId: employees.nationalId,
        education: employees.education,
        gender: employees.gender,
        religion: employees.religion,
        bloodGroup: employees.bloodGroup,
        experience: employees.experience,
        email: employees.email,
        dateOfBirth: employees.dateOfBirth,
        address: employees.address,
        showOnWebsite: employees.showOnWebsite,
        photoUrl: employees.photoUrl,
        portalUsername: employees.portalUsername,
      })
      .from(employees)
      .where(eq(employees.tenantId, tenantId))
      .orderBy(asc(employees.name));
    const payments = await this.db
      .select({ employeeId: salaryPayments.employeeId, salaryMonth: salaryPayments.salaryMonth, paidOn: salaryPayments.paidOn, net: salaryPayments.net })
      .from(salaryPayments)
      .where(eq(salaryPayments.tenantId, tenantId))
      .orderBy(desc(salaryPayments.paidOn));
    const marks = await this.db
      .select({ employeeId: attendanceRecords.employeeId, attendanceDate: attendanceRecords.attendanceDate, status: attendanceRecords.status, markedTime: attendanceRecords.markedTime })
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.tenantId, tenantId), isNotNull(attendanceRecords.employeeId)))
      .orderBy(desc(attendanceRecords.attendanceDate));
    return people.map((person) => {
      const paid = payments.filter((row) => row.employeeId === person.id);
      const attendance = marks.filter((row) => row.employeeId === person.id);
      return {
        ...withStaffDesignation(person),
        password: null,
        passwordNote: person.portalUsername ? "This password was shown once and is not stored." : "No portal login.",
        salaryStatus: paid.length ? "SALARY RECEIVED" : "SALARY NOT RECEIVED",
        latestSalary: paid[0] ? { month: paid[0].salaryMonth, paidOn: paid[0].paidOn, net: paid[0].net } : null,
        attendance: {
          present: attendance.filter((row) => row.status === "present").length,
          leave: attendance.filter((row) => row.status === "leave").length,
          absent: attendance.filter((row) => row.status === "absent").length,
          rows: attendance.map((row) => ({ date: row.attendanceDate, status: row.status, time: row.markedTime })),
        },
      };
    });
  }

  async listEmployees(tenantId: string) {
    const rows = await this.db
      .select({
        id: employees.id,
        staffCode: employees.staffCode,
        name: employees.name,
        phone: employees.phone,
        email: employees.email,
        staffRole: employees.staffRole,
        status: employees.status,
        photoUrl: employees.photoUrl,
        departmentId: employees.departmentId,
        designationId: employees.designationId,
        departmentName: staffDepartments.name,
        designationName: staffDesignations.name,
      })
      .from(employees)
      .leftJoin(staffDepartments, eq(staffDepartments.id, employees.departmentId))
      .leftJoin(staffDesignations, eq(staffDesignations.id, employees.designationId))
      .where(eq(employees.tenantId, tenantId))
      .orderBy(employees.name);
    return rows.map((row) => ({
      id: row.id,
      staffCode: row.staffCode,
      name: row.name,
      phone: row.phone,
      email: row.email,
      staffRole: row.staffRole,
      status: row.status,
      photoUrl: row.photoUrl,
      departmentId: row.departmentId,
      designationId: row.designationId,
      department: row.departmentName ?? "",
      designation: row.designationName ?? STAFF_ROLE_LABELS[row.staffRole as (typeof STAFF_ROLES)[number]] ?? row.staffRole,
    }));
  }

  async setEmployeeStatus(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.getEmployee(tenantId, id);
    const status = body.status === "inactive" ? "inactive" : "active";
    await this.db.update(employees).set({ status }).where(and(eq(employees.id, id), eq(employees.tenantId, tenantId)));
    const [row] = await this.db
      .select({
        id: employees.id,
        staffCode: employees.staffCode,
        name: employees.name,
        phone: employees.phone,
        email: employees.email,
        staffRole: employees.staffRole,
        status: employees.status,
        photoUrl: employees.photoUrl,
        departmentId: employees.departmentId,
        designationId: employees.designationId,
        departmentName: staffDepartments.name,
        designationName: staffDesignations.name,
      })
      .from(employees)
      .leftJoin(staffDepartments, eq(staffDepartments.id, employees.departmentId))
      .leftJoin(staffDesignations, eq(staffDesignations.id, employees.designationId))
      .where(and(eq(employees.id, id), eq(employees.tenantId, tenantId)))
      .limit(1);
    return {
      ...row,
      department: row?.departmentName ?? "",
      designation: row?.designationName ?? STAFF_ROLE_LABELS[row?.staffRole as (typeof STAFF_ROLES)[number]] ?? row?.staffRole,
    };
  }

  async getEmployee(tenantId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(employees)
      .where(and(eq(employees.id, id), eq(employees.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Employee not found");
    return withStaffDesignation(row);
  }

  async listEmployeeLogins(tenantId: string) {
    const rows = await this.db
      .select({
        id: employees.id,
        staffCode: employees.staffCode,
        name: employees.name,
        staffRole: employees.staffRole,
        phone: employees.phone,
        username: employees.portalUsername,
        hasPassword: sql<boolean>`${employees.portalPasswordHash} is not null`,
      })
      .from(employees)
      .where(eq(employees.tenantId, tenantId))
      .orderBy(asc(employees.name));
    return { rows: rows.map((row) => ({ ...row, hasPassword: Boolean(row.hasPassword) })) };
  }

  async saveEmployeePortal(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireEmployee(tenantId, id);
    const username = required(body.username, "Username").trim();
    if (!/^[a-zA-Z0-9]{1,32}$/.test(username)) throw new BadRequestException("Use 1 to 32 letters or numbers");
    const [studentClash] = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), sql`lower(${students.portalUsername}) = ${username.toLowerCase()}`))
      .limit(1);
    if (studentClash) throw new ConflictException("That username is already used.");
    const [staffClash] = await this.db
      .select({ id: employees.id, portalPasswordHash: employees.portalPasswordHash })
      .from(employees)
      .where(and(eq(employees.tenantId, tenantId), sql`lower(${employees.portalUsername}) = ${username.toLowerCase()}`))
      .limit(1);
    if (staffClash && staffClash.id !== id) throw new ConflictException("That username is already used.");
    const current = staffClash?.id === id ? staffClash : (await this.db.select({ portalPasswordHash: employees.portalPasswordHash }).from(employees).where(eq(employees.id, id)).limit(1))[0];
    const supplied = typeof body.password === "string" ? body.password.trim() : "";
    let password: string | null = null;
    let passwordHash: string | undefined;
    if (supplied) {
      if (supplied.length < 6 || supplied.length > 64) throw new BadRequestException("Password must be 6 to 64 characters");
      passwordHash = hashPassword(supplied);
      password = supplied;
    } else if (!current?.portalPasswordHash) {
      password = this.oneTimePortalPassword();
      passwordHash = hashPassword(password);
    }
    await this.db
      .update(employees)
      .set({
        portalUsername: username,
        ...(passwordHash ? { portalPasswordHash: passwordHash } : {}),
      })
      .where(and(eq(employees.id, id), eq(employees.tenantId, tenantId)));
    return {
      username,
      password,
      hasPassword: true,
      passwordNote: password
        ? "This password is shown once. It is not stored in plain text."
        : "Username saved. The password was not changed.",
    };
  }

  async employeeFormSettings(tenantId: string) {
    if (!tableReady(employeeFormSettings)) return { hiddenFields: [] as string[] };
    try {
      const [row] = await this.db.select().from(employeeFormSettings).where(eq(employeeFormSettings.tenantId, tenantId)).limit(1);
      if (row) return { hiddenFields: row.hiddenFields ?? [] };
      const [created] = await this.db.insert(employeeFormSettings).values({ tenantId, hiddenFields: [] }).returning();
      return { hiddenFields: created?.hiddenFields ?? [] };
    } catch (error) {
      if (schemaUnavailable(error)) return { hiddenFields: [] as string[] };
      throw error;
    }
  }

  async saveEmployeeFormSettings(tenantId: string, body: Record<string, unknown>) {
    const hiddenFields = Array.isArray(body.hiddenFields)
      ? body.hiddenFields.filter((item): item is string => typeof item === "string")
      : [];
    if (!tableReady(employeeFormSettings)) return { hiddenFields };
    await this.employeeFormSettings(tenantId);
    const [row] = await this.db
      .update(employeeFormSettings)
      .set({ hiddenFields, updatedAt: new Date() })
      .where(eq(employeeFormSettings.tenantId, tenantId))
      .returning();
    return { hiddenFields: row?.hiddenFields ?? hiddenFields };
  }

  private async nextStaffCode(tenantId: string) {
    const rows = await this.db.select({ staffCode: employees.staffCode }).from(employees).where(eq(employees.tenantId, tenantId));
    let max = 0;
    for (const row of rows) {
      const match = /^EMP-(\d+)$/i.exec(row.staffCode ?? "");
      if (match) max = Math.max(max, Number(match[1]));
    }
    return `EMP-${String(max + 1).padStart(4, "0")}`;
  }

  private staffValues(body: Record<string, unknown>, photoUrl: string | null | undefined) {
    const role = required(body.staffRole, "Employee role");
    if (!STAFF_ROLES.includes(role as (typeof STAFF_ROLES)[number])) {
      throw new BadRequestException("Choose a valid role");
    }
    const gender = optional(body.gender);
    if (gender && gender !== "male" && gender !== "female" && gender !== "other") {
      throw new BadRequestException("Gender must be male, female, or other");
    }
    const bloodGroup = optional(body.bloodGroup);
    const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
    if (bloodGroup && !bloodGroups.includes(bloodGroup)) {
      throw new BadRequestException("Choose a valid blood group");
    }
    const email = optional(body.email);
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new BadRequestException("Enter a valid email address");
    }
    const religion = optional(body.religion);
    const religions = ["Hinduism", "Buddhism", "Islam", "Christianity", "Kirat", "Sikhism", "Other"];
    if (religion && !religions.includes(religion)) {
      throw new BadRequestException("Choose a valid religion");
    }
    const guardianName = personName(body.fatherOrHusband, "Name", false);
    const guardianRelation = optional(body.fatherOrHusbandRelation);
    if (guardianRelation && guardianRelation !== "father" && guardianRelation !== "husband") {
      throw new BadRequestException("Choose Father or Husband");
    }
    if (guardianName && !guardianRelation) {
      throw new BadRequestException("Choose whether this is the father or the husband");
    }
    return {
      name: personName(body.name, "Employee name"),
      phone: nepalMobile(body.phone) ?? "",
      joiningDate: isoDate(body.joiningDate, "Date of joining", true) as string,
      staffRole: role as (typeof STAFF_ROLES)[number],
      monthlySalary: money(body.monthlySalary, "Monthly salary", "Employee salary is too much"),
      fatherOrHusband: guardianName,
      fatherOrHusbandRelation: guardianName ? guardianRelation : null,
      nationalId: optional(body.nationalId),
      education: optional(body.education),
      gender,
      religion,
      bloodGroup,
      experience: optional(body.experience),
      email,
      dateOfBirth: isoDate(body.dateOfBirth, "Date of birth"),
      address: optional(body.address),
      showOnWebsite: body.showOnWebsite === true || body.showOnWebsite === "true",
      ...(photoUrl !== undefined ? { photoUrl } : {}),
    };
  }

  async createEmployee(tenantId: string, body: Record<string, unknown>) {
    const values = this.staffValues(body, photo(body.photoUrl, 100 * 1024) ?? null);
    try {
      return await this.db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`employee-create:${tenantId}`}))`);
      const [recent] = await tx
        .select()
        .from(employees)
        .where(
          and(
            eq(employees.tenantId, tenantId),
            eq(employees.name, values.name),
            eq(employees.phone, values.phone),
            eq(employees.joiningDate, values.joiningDate),
            gte(employees.createdAt, new Date(Date.now() - 15_000)),
          ),
        )
        .limit(1);
      if (recent) return withStaffDesignation(recent);
      const codes = await tx.select({ staffCode: employees.staffCode }).from(employees).where(eq(employees.tenantId, tenantId));
      let max = 0;
      for (const row of codes) {
        const match = /^EMP-(\d+)$/i.exec(row.staffCode ?? "");
        if (match) max = Math.max(max, Number(match[1]));
      }
      const [row] = await tx
        .insert(employees)
        .values({
          tenantId,
          staffCode: `EMP-${String(max + 1).padStart(4, "0")}`,
          ...values,
        })
        .returning();
      return withStaffDesignation(row);
    });
    } catch (error) {
      if (isNumericOverflow(error)) {
        throw new BadRequestException("Employee salary is too much");
      }
      throw error;
    }
  }

  async updateEmployee(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireEmployee(tenantId, id);
    const status = body.status === "inactive" ? "inactive" : "active";
    try {
      const [row] = await this.db
        .update(employees)
        .set({
          ...this.staffValues(body, photo(body.photoUrl, 100 * 1024)),
          status,
        })
        .where(and(eq(employees.id, id), eq(employees.tenantId, tenantId)))
        .returning();
      return withStaffDesignation(row);
    } catch (error) {
      if (isNumericOverflow(error)) {
        throw new BadRequestException("Employee salary is too much");
      }
      throw error;
    }
  }

  async deleteEmployee(tenantId: string, id: string) {
    await this.requireEmployee(tenantId, id);
    const [assigned] = await this.db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(and(eq(classes.teacherId, id), eq(classes.tenantId, tenantId)))
      .limit(1);
    if (assigned) {
      throw new ConflictException(`This employee is the class teacher of ${assigned.name}. Choose another teacher first.`);
    }
    await this.db.delete(employees).where(and(eq(employees.id, id), eq(employees.tenantId, tenantId)));
    return { ok: true };
  }

  async listClasses(tenantId: string) {
    const rows = await this.db
      .select({
        id: classes.id,
        name: classes.name,
        monthlyFee: classes.monthlyFee,
        teacherId: classes.teacherId,
        teacherName: employees.name,
        updatedAt: classes.updatedAt,
      })
      .from(classes)
      .leftJoin(employees, eq(employees.id, classes.teacherId))
      .where(eq(classes.tenantId, tenantId))
      .orderBy(classes.name);
    const stats = await this.db
      .select({
        classId: students.classId,
        total: count(),
        boys: sql<number>`count(*) filter (where ${students.gender} = 'male')`.mapWith(Number),
        girls: sql<number>`count(*) filter (where ${students.gender} = 'female')`.mapWith(Number),
      })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), eq(students.status, "active")))
      .groupBy(students.classId);
    const byClass = new Map(stats.map((row) => [row.classId, row]));
    const links = await this.db
      .select({
        classId: classSectionAssignments.classId,
        sectionId: academicSections.id,
        name: academicSections.name,
      })
      .from(classSectionAssignments)
      .innerJoin(academicSections, eq(academicSections.id, classSectionAssignments.sectionId))
      .where(eq(classSectionAssignments.tenantId, tenantId))
      .orderBy(asc(academicSections.name));
    const sectionStats = await this.db
      .select({
        classId: students.classId,
        sectionId: students.sectionId,
        total: count(),
      })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), eq(students.status, "active")))
      .groupBy(students.classId, students.sectionId);
    const sectionCount = new Map(sectionStats.map((row) => [`${row.classId}:${row.sectionId ?? ""}`, row.total]));
    const sectionsByClass = new Map<string, { id: string; name: string; studentCount: number }[]>();
    for (const link of links) {
      const list = sectionsByClass.get(link.classId) ?? [];
      list.push({
        id: link.sectionId,
        name: link.name,
        studentCount: sectionCount.get(`${link.classId}:${link.sectionId}`) ?? 0,
      });
      sectionsByClass.set(link.classId, list);
    }
    return rows.map((row) => {
      const stat = byClass.get(row.id);
      const studentCount = stat?.total ?? 0;
      const boys = stat?.boys ?? 0;
      const girls = stat?.girls ?? 0;
      const unspecified = Math.max(0, studentCount - boys - girls);
      return {
        ...row,
        teacherName: row.teacherName ?? "",
        studentCount,
        boys,
        girls,
        unspecified,
        sections: sectionsByClass.get(row.id) ?? [],
      };
    });
  }

  private async requireSection(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: academicSections.id })
      .from(academicSections)
      .where(and(eq(academicSections.id, id), eq(academicSections.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new BadRequestException("Section is required");
    return row.id;
  }

  private async attachClassSection(tenantId: string, classId: string, sectionId: string) {
    await this.requireSection(tenantId, sectionId);
    await this.db
      .insert(classSectionAssignments)
      .values({ tenantId, classId, sectionId })
      .onConflictDoNothing({ target: [classSectionAssignments.classId, classSectionAssignments.sectionId] });
  }

  listClassTeachers(tenantId: string) {
    return this.db
      .select({
        id: classSectionAssignments.id,
        classId: classes.id,
        className: classes.name,
        sectionId: academicSections.id,
        sectionName: academicSections.name,
        teacherId: employees.id,
        teacherName: employees.name,
      })
      .from(classSectionAssignments)
      .innerJoin(classes, eq(classes.id, classSectionAssignments.classId))
      .innerJoin(academicSections, eq(academicSections.id, classSectionAssignments.sectionId))
      .innerJoin(employees, eq(employees.id, classSectionAssignments.teacherId))
      .where(eq(classSectionAssignments.tenantId, tenantId))
      .orderBy(asc(classes.name), asc(academicSections.name));
  }

  private async requireFreeClassTeacher(
    tenantId: string,
    teacherId: string,
    classId: string,
    sectionId: string,
    exceptId?: string,
  ) {
    const filters = [
      eq(classSectionAssignments.tenantId, tenantId),
      eq(classSectionAssignments.teacherId, teacherId),
      or(ne(classSectionAssignments.classId, classId), ne(classSectionAssignments.sectionId, sectionId)),
    ];
    if (exceptId) filters.push(ne(classSectionAssignments.id, exceptId));
    const [taken] = await this.db
      .select({
        className: classes.name,
        sectionName: academicSections.name,
      })
      .from(classSectionAssignments)
      .innerJoin(classes, eq(classes.id, classSectionAssignments.classId))
      .innerJoin(academicSections, eq(academicSections.id, classSectionAssignments.sectionId))
      .where(and(...filters))
      .limit(1);
    if (taken) {
      throw new ConflictException(
        `This teacher has already been assigned as class teacher for ${taken.className} ${taken.sectionName}. Choose another teacher.`,
      );
    }
  }

  async saveClassTeacher(tenantId: string, body: Record<string, unknown>, id?: string) {
    const classId = required(body.classId, "Class");
    const sectionId = required(body.sectionId, "Section");
    const teacherId = required(body.teacherId, "Teacher");
    await this.requireClass(tenantId, classId);
    await this.requireSection(tenantId, sectionId);
    await this.requireEmployee(tenantId, teacherId);
    await this.requireFreeClassTeacher(tenantId, teacherId, classId, sectionId, id);
    let row;
    try {
      if (id) {
        const [updated] = await this.db
          .update(classSectionAssignments)
          .set({ classId, sectionId, teacherId })
          .where(and(eq(classSectionAssignments.id, id), eq(classSectionAssignments.tenantId, tenantId)))
          .returning();
        if (!updated) throw new NotFoundException("Class teacher not found");
        row = updated;
      } else {
        const [saved] = await this.db
          .insert(classSectionAssignments)
          .values({ tenantId, classId, sectionId, teacherId })
          .onConflictDoUpdate({
            target: [classSectionAssignments.classId, classSectionAssignments.sectionId],
            set: { teacherId },
          })
          .returning();
        row = saved;
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      const constraint = uniqueConstraint(error);
      if (constraint.includes("class_teacher_once")) {
        this.rethrowUnique(error, "This teacher has already been assigned as class teacher for another class and section");
      }
      this.rethrowUnique(error, "This class already has a teacher for that section");
    }
    await this.db
      .update(classes)
      .set({ teacherId, updatedAt: new Date() })
      .where(and(eq(classes.id, classId), eq(classes.tenantId, tenantId)));
    return row;
  }

  async deleteClassTeacher(tenantId: string, id: string) {
    const [row] = await this.db
      .update(classSectionAssignments)
      .set({ teacherId: null })
      .where(and(eq(classSectionAssignments.id, id), eq(classSectionAssignments.tenantId, tenantId)))
      .returning({ id: classSectionAssignments.id });
    if (!row) throw new NotFoundException("Class teacher not found");
    return { ok: true };
  }

  private async defaultClassTeacher(tenantId: string) {
    const [row] = await this.db
      .select({ id: employees.id })
      .from(employees)
      .where(eq(employees.tenantId, tenantId))
      .orderBy(asc(employees.name))
      .limit(1);
    if (!row) throw new BadRequestException("Add an employee before creating a class");
    return row.id;
  }

  async createClass(tenantId: string, body: Record<string, unknown>) {
    const name = className(body.name);
    const sectionId = optional(body.sectionId);
    const [existing] = await this.db
      .select()
      .from(classes)
      .where(and(eq(classes.tenantId, tenantId), eq(classes.name, name)))
      .limit(1);
    if (existing) {
      if (!sectionId) throw new ConflictException("A class with this name already exists");
      await this.attachClassSection(tenantId, existing.id, sectionId);
      return existing;
    }
    const teacherId = optional(body.teacherId) ?? (await this.defaultClassTeacher(tenantId));
    await this.requireEmployee(tenantId, teacherId);
    const monthlyFee =
      body.monthlyFee === undefined || body.monthlyFee === null || body.monthlyFee === ""
        ? "0"
        : money(body.monthlyFee, "Monthly tuition");
    const [row] = await this.db
      .insert(classes)
      .values({
        tenantId,
        name,
        monthlyFee,
        teacherId,
      })
      .returning();
    if (sectionId) await this.attachClassSection(tenantId, row.id, sectionId);
    return row;
  }

  async updateClass(tenantId: string, id: string, body: Record<string, unknown>) {
    const [current] = await this.db
      .select()
      .from(classes)
      .where(and(eq(classes.id, id), eq(classes.tenantId, tenantId)))
      .limit(1);
    if (!current) throw new NotFoundException("Class not found");
    const teacherId = optional(body.teacherId) ?? current.teacherId;
    await this.requireEmployee(tenantId, teacherId);
    const name = body.name === undefined ? current.name : className(body.name);
    const monthlyFee =
      body.monthlyFee === undefined || body.monthlyFee === null || body.monthlyFee === ""
        ? current.monthlyFee
        : money(body.monthlyFee, "Monthly tuition");
    try {
      const [row] = await this.db
        .update(classes)
        .set({
          name,
          monthlyFee,
          teacherId,
          updatedAt: new Date(),
        })
        .where(and(eq(classes.id, id), eq(classes.tenantId, tenantId)))
        .returning();
      const sectionId = optional(body.sectionId);
      if (sectionId) await this.attachClassSection(tenantId, id, sectionId);
      return row;
    } catch (error) {
      this.rethrowUnique(error, "A class with this name already exists");
    }
  }

  async deleteClass(tenantId: string, id: string) {
    await this.requireClass(tenantId, id);
    await this.db.delete(classes).where(and(eq(classes.id, id), eq(classes.tenantId, tenantId)));
    return { ok: true };
  }

  listSections(tenantId: string) {
    return this.db
      .select()
      .from(academicSections)
      .where(eq(academicSections.tenantId, tenantId))
      .orderBy(asc(academicSections.name));
  }

  async addSection(tenantId: string, body: Record<string, unknown>) {
    try {
      const [row] = await this.db
        .insert(academicSections)
        .values({ tenantId, name: titledName(body.name, "Section name") })
        .returning();
      return row;
    } catch (error) {
      this.rethrowUnique(error, "A section with this name already exists");
    }
  }

  async updateSection(tenantId: string, id: string, body: Record<string, unknown>) {
    try {
      const [row] = await this.db
        .update(academicSections)
        .set({ name: titledName(body.name, "Section name"), updatedAt: new Date() })
        .where(and(eq(academicSections.id, id), eq(academicSections.tenantId, tenantId)))
        .returning();
      if (!row) throw new NotFoundException("Section not found");
      return row;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.rethrowUnique(error, "A section with this name already exists");
    }
  }

  async deleteSection(tenantId: string, id: string) {
    const result = await this.db
      .delete(academicSections)
      .where(and(eq(academicSections.id, id), eq(academicSections.tenantId, tenantId)))
      .returning({ id: academicSections.id });
    if (!result.length) throw new NotFoundException("Section not found");
    return { ok: true };
  }

  listSubjects(tenantId: string, classId: string, optional?: string) {
    const filters = [eq(subjects.tenantId, tenantId), eq(subjects.classId, classId)];
    if (optional === "1" || optional === "true") filters.push(eq(subjects.optional, true));
    if (optional === "0" || optional === "false") filters.push(eq(subjects.optional, false));
    return this.db
      .select()
      .from(subjects)
      .where(and(...filters))
      .orderBy(subjects.name);
  }

  async addSubject(tenantId: string, body: Record<string, unknown>) {
    const classId = required(body.classId, "Class");
    await this.requireClass(tenantId, classId);
    const totalMarks = Number(body.totalMarks);
    if (!Number.isInteger(totalMarks) || totalMarks <= 0) {
      throw new BadRequestException("Total marks must be a whole number above zero");
    }
    try {
      const [row] = await this.db
        .insert(subjects)
        .values({
          tenantId,
          classId,
          name: titledName(body.name, "Subject name"),
          totalMarks,
          optional: body.optional === true || body.optional === "true" || body.optional === "1",
        })
        .returning();
      return row;
    } catch (error) {
      this.rethrowUnique(error, "This class already has that subject");
    }
  }

  async deleteSubject(tenantId: string, id: string) {
    const result = await this.db
      .delete(subjects)
      .where(and(eq(subjects.id, id), eq(subjects.tenantId, tenantId)))
      .returning({ id: subjects.id });
    if (!result.length) throw new NotFoundException("Subject not found");
    return { ok: true };
  }

  private subjectKind(value: unknown) {
    const raw = String(value ?? "theory").trim().toLowerCase();
    if (raw !== "theory" && raw !== "practical") throw new BadRequestException("Subject type must be Theory or Practical");
    return raw;
  }

  private subjectCode(value: unknown) {
    const code = required(value, "Subject code");
    if (!isClassTitle(code)) throw new BadRequestException(CLASS_NAME_ERROR);
    return code;
  }

  private async librarySubjectCategory(tenantId: string, value: unknown) {
    const id = optional(value);
    if (!id) return null;
    const [row] = await this.db
      .select({ id: libraryBookCategories.id })
      .from(libraryBookCategories)
      .where(and(eq(libraryBookCategories.id, id), eq(libraryBookCategories.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new BadRequestException("That book category was not found.");
    return row.id;
  }

  listSubjectCatalog(tenantId: string, optional?: string) {
    const filters = [eq(subjectCatalog.tenantId, tenantId)];
    if (optional === "1" || optional === "true") filters.push(eq(subjectCatalog.optional, true));
    if (optional === "0" || optional === "false") filters.push(eq(subjectCatalog.optional, false));
    return this.db
      .select({
        id: subjectCatalog.id,
        tenantId: subjectCatalog.tenantId,
        name: subjectCatalog.name,
        kind: subjectCatalog.kind,
        code: subjectCatalog.code,
        optional: subjectCatalog.optional,
        libraryCategoryId: subjectCatalog.libraryCategoryId,
        categoryName: libraryBookCategories.name,
        createdAt: subjectCatalog.createdAt,
        updatedAt: subjectCatalog.updatedAt,
      })
      .from(subjectCatalog)
      .leftJoin(libraryBookCategories, eq(libraryBookCategories.id, subjectCatalog.libraryCategoryId))
      .where(and(...filters))
      .orderBy(asc(subjectCatalog.name));
  }

  private catalogOptional(value: unknown) {
    return value === true || value === "true" || value === "1";
  }

  async addCatalogSubject(tenantId: string, body: Record<string, unknown>) {
    try {
      const libraryCategoryId = await this.librarySubjectCategory(tenantId, body.libraryCategoryId ?? body.categoryId);
      const [row] = await this.db
        .insert(subjectCatalog)
        .values({
          tenantId,
          name: titledName(body.name, "Subject name"),
          kind: this.subjectKind(body.kind),
          code: this.subjectCode(body.code),
          optional: this.catalogOptional(body.optional),
          libraryCategoryId,
        })
        .returning();
      return row;
    } catch (error) {
      this.rethrowUnique(error, "A subject with this name or code already exists");
    }
  }

  async updateCatalogSubject(tenantId: string, id: string, body: Record<string, unknown>) {
    const [current] = await this.db
      .select()
      .from(subjectCatalog)
      .where(and(eq(subjectCatalog.id, id), eq(subjectCatalog.tenantId, tenantId)))
      .limit(1);
    if (!current) throw new NotFoundException("Subject not found");
    try {
      const [row] = await this.db
        .update(subjectCatalog)
        .set({
          name: titledName(body.name, "Subject name"),
          kind: this.subjectKind(body.kind),
          code: this.subjectCode(body.code),
          optional: this.catalogOptional(body.optional),
          libraryCategoryId: await this.librarySubjectCategory(
            tenantId,
            body.libraryCategoryId ?? body.categoryId ?? current.libraryCategoryId,
          ),
          updatedAt: new Date(),
        })
        .where(and(eq(subjectCatalog.id, id), eq(subjectCatalog.tenantId, tenantId)))
        .returning();
      if (!row) throw new NotFoundException("Subject not found");
      await this.db
        .update(subjects)
        .set({ name: row.name, optional: row.optional })
        .where(and(eq(subjects.tenantId, tenantId), eq(subjects.name, current.name)));
      return row;
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      this.rethrowUnique(error, "A subject with this name or code already exists");
    }
  }

  async deleteCatalogSubject(tenantId: string, id: string) {
    const [used] = await this.db
      .select({ id: libraryBooks.id })
      .from(libraryBooks)
      .where(and(eq(libraryBooks.tenantId, tenantId), eq(libraryBooks.subjectId, id)))
      .limit(1);
    if (used) throw new BadRequestException("Remove this subject from library books before deleting it.");
    const result = await this.db
      .delete(subjectCatalog)
      .where(and(eq(subjectCatalog.id, id), eq(subjectCatalog.tenantId, tenantId)))
      .returning({ id: subjectCatalog.id });
    if (!result.length) throw new NotFoundException("Subject not found");
    return { ok: true };
  }

  listAssignedSubjects(tenantId: string, classId: string, sectionId: string) {
    if (!classId?.trim() || !sectionId?.trim()) throw new BadRequestException("Class and section are required");
    return this.db
      .select({
        id: assignedSubjects.id,
        classId: assignedSubjects.classId,
        sectionId: assignedSubjects.sectionId,
        catalogId: assignedSubjects.catalogId,
        classSubjectId: subjects.id,
        name: subjectCatalog.name,
        kind: subjectCatalog.kind,
        code: subjectCatalog.code,
        optional: subjectCatalog.optional,
      })
      .from(assignedSubjects)
      .innerJoin(subjectCatalog, eq(subjectCatalog.id, assignedSubjects.catalogId))
      .leftJoin(
        subjects,
        and(eq(subjects.classId, assignedSubjects.classId), eq(subjects.name, subjectCatalog.name), eq(subjects.tenantId, tenantId)),
      )
      .where(
        and(
          eq(assignedSubjects.tenantId, tenantId),
          eq(assignedSubjects.classId, classId),
          eq(assignedSubjects.sectionId, sectionId),
        ),
      )
      .orderBy(asc(subjectCatalog.name));
  }

  private async ensureClassSubject(tenantId: string, classId: string, name: string, optional = false) {
    const [existing] = await this.db
      .select({ id: subjects.id })
      .from(subjects)
      .where(and(eq(subjects.tenantId, tenantId), eq(subjects.classId, classId), eq(subjects.name, name)))
      .limit(1);
    if (existing) {
      await this.db.update(subjects).set({ optional }).where(eq(subjects.id, existing.id));
      return existing;
    }
    const [row] = await this.db
      .insert(subjects)
      .values({ tenantId, classId, name, totalMarks: 100, optional })
      .onConflictDoNothing()
      .returning({ id: subjects.id });
    return row;
  }

  async saveAssignedSubjects(tenantId: string, body: Record<string, unknown>) {
    const classId = required(body.classId, "Class");
    const sectionId = required(body.sectionId, "Section");
    await this.requireClass(tenantId, classId);
    await this.requireSection(tenantId, sectionId);
    await this.attachClassSection(tenantId, classId, sectionId);
    const raw = Array.isArray(body.catalogIds) ? body.catalogIds : [];
    const catalogIds = [...new Set(raw.map((value) => String(value ?? "").trim()).filter(Boolean))];
    const catalog =
      catalogIds.length === 0
        ? []
        : await this.db
            .select()
            .from(subjectCatalog)
            .where(and(eq(subjectCatalog.tenantId, tenantId), inArray(subjectCatalog.id, catalogIds)));
    if (catalog.length !== catalogIds.length) throw new BadRequestException("A selected subject is not in the catalog");
    await this.db.transaction(async (tx) => {
      await tx
        .delete(assignedSubjects)
        .where(
          and(eq(assignedSubjects.tenantId, tenantId), eq(assignedSubjects.classId, classId), eq(assignedSubjects.sectionId, sectionId)),
        );
      if (catalog.length) {
        await tx.insert(assignedSubjects).values(
          catalog.map((item) => ({ tenantId, classId, sectionId, catalogId: item.id })),
        );
      }
    });
    for (const item of catalog) {
      await this.ensureClassSubject(tenantId, classId, item.name, item.optional);
    }
    return this.listAssignedSubjects(tenantId, classId, sectionId);
  }

  async deleteAssignedSubject(tenantId: string, id: string) {
    const result = await this.db
      .delete(assignedSubjects)
      .where(and(eq(assignedSubjects.id, id), eq(assignedSubjects.tenantId, tenantId)))
      .returning({ id: assignedSubjects.id });
    if (!result.length) throw new NotFoundException("Assigned subject not found");
    return { ok: true };
  }

  private async requireOptionalSubject(tenantId: string, subjectId: string) {
    const [subject] = await this.db
      .select()
      .from(subjects)
      .where(and(eq(subjects.id, subjectId), eq(subjects.tenantId, tenantId)));
    if (!subject) throw new NotFoundException("Subject not found");
    return subject;
  }

  async listOptionalSubjectStudents(tenantId: string, subjectId: string, sectionId?: string) {
    const subject = await this.requireOptionalSubject(tenantId, subjectId);
    const filters = [eq(students.tenantId, tenantId), eq(students.classId, subject.classId)];
    if (sectionId?.trim()) {
      await this.requireSection(tenantId, sectionId);
      filters.push(or(eq(students.sectionId, sectionId), isNull(students.sectionId)) as SQL);
    }
    const people = await this.db
      .select({
        id: students.id,
        name: students.name,
        registrationNo: students.registrationNo,
        classId: students.classId,
        className: classes.name,
        fatherName: students.fatherName,
        status: students.status,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(...filters))
      .orderBy(students.name);
    const assigned = await this.db
      .select({ studentId: studentOptionalSubjects.studentId })
      .from(studentOptionalSubjects)
      .where(and(eq(studentOptionalSubjects.tenantId, tenantId), eq(studentOptionalSubjects.subjectId, subjectId)));
    const taken = new Set(assigned.map((row) => row.studentId));
    return people.map((row) => ({ ...row, assigned: taken.has(row.id) }));
  }

  async saveOptionalSubjectStudents(tenantId: string, subjectId: string, body: Record<string, unknown>) {
    const subject = await this.requireOptionalSubject(tenantId, subjectId);
    const sectionId = optional(body.sectionId);
    if (sectionId) await this.requireSection(tenantId, sectionId);
    const raw = Array.isArray(body.studentIds) ? body.studentIds : [];
    const studentIds = [...new Set(raw.map((value) => String(value ?? "").trim()).filter(Boolean))];
    const peopleFilters = [eq(students.tenantId, tenantId), eq(students.classId, subject.classId)];
    if (sectionId) peopleFilters.push(or(eq(students.sectionId, sectionId), isNull(students.sectionId)) as SQL);
    const people = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(...peopleFilters));
    const allowed = new Set(people.map((row) => row.id));
    if (studentIds.some((id) => !allowed.has(id))) {
      throw new BadRequestException("A selected student is not in this class and section");
    }
    const sectionStudentIds = people.map((row) => row.id);
    await this.db.transaction(async (tx) => {
      if (sectionStudentIds.length) {
        await tx.delete(studentOptionalSubjects).where(
          and(
            eq(studentOptionalSubjects.tenantId, tenantId),
            eq(studentOptionalSubjects.subjectId, subjectId),
            inArray(studentOptionalSubjects.studentId, sectionStudentIds),
          ),
        );
      }
      if (studentIds.length) {
        await tx.insert(studentOptionalSubjects).values(
          studentIds.map((studentId) => ({ tenantId, studentId, subjectId })),
        );
      }
    });
    return this.listOptionalSubjectStudents(tenantId, subjectId, sectionId ?? undefined);
  }

  async listFamilies(tenantId: string) {
    const rows = await this.db
      .select({
        id: families.id,
        code: families.code,
        name: families.name,
        phone: families.phone,
        guardianName: families.guardianName,
        status: families.status,
      })
      .from(families)
      .where(eq(families.tenantId, tenantId))
      .orderBy(asc(families.name));
    const active = rows.filter((row) => row.status !== "inactive");
    const guardians = tableReady(familyGuardians)
      ? await this.db
          .select({ familyId: familyGuardians.familyId, name: familyGuardians.name })
          .from(familyGuardians)
          .where(eq(familyGuardians.tenantId, tenantId))
      : [];
    return active.map((row) => ({
      ...row,
      members: guardians.filter((guardian) => guardian.familyId === row.id && guardian.name).map((guardian) => guardian.name),
    }));
  }

  async familyRecords(tenantId: string, query: Record<string, unknown> = {}) {
    const view = this.familyView(query.view);
    const pageSize = [10, 25, 50, 100].includes(Number(query.pageSize)) ? Number(query.pageSize) : 25;
    const page = Math.max(1, Number(query.page) || 1);
    const needle = typeof query.q === "string" ? query.q.trim().toLowerCase() : "";
    const summaries = await this.familySummaries(tenantId);
    const filtered = summaries.filter((row) => {
      if (!familyMatchesView(row.effectiveStatus, view)) return false;
      if (!needle) return true;
      return familySearchHay([
        row.code,
        row.name,
        row.guardianName,
        row.phone,
        row.fatherName,
        row.motherName,
        ...row.guardians.map((guardian) => `${guardian.name} ${guardian.phone ?? ""}`),
        ...row.students.map((student) => `${student.name} ${student.registrationNo}`),
      ]).includes(needle);
    });
    const start = (page - 1) * pageSize;
    return {
      view,
      page,
      pageSize,
      total: filtered.length,
      counts: {
        all: summaries.length,
        active: summaries.filter((row) => row.effectiveStatus === "active").length,
        inactive: summaries.filter((row) => row.effectiveStatus === "inactive").length,
        linkedStudents: summaries.reduce((sum, row) => sum + row.linkedCount, 0),
      },
      rows: filtered.slice(start, start + pageSize),
    };
  }

  async getFamily(tenantId: string, id: string) {
    const summaries = await this.familySummaries(tenantId);
    const family = summaries.find((row) => row.id === id);
    if (!family) throw new NotFoundException("Family not found");
    const history = tableReady(familyStatusEvents)
      ? await this.db
          .select({
            id: familyStatusEvents.id,
            action: familyStatusEvents.action,
            reason: familyStatusEvents.reason,
            actorName: familyStatusEvents.actorName,
            createdAt: familyStatusEvents.createdAt,
          })
          .from(familyStatusEvents)
          .where(and(eq(familyStatusEvents.tenantId, tenantId), eq(familyStatusEvents.familyId, id)))
          .orderBy(desc(familyStatusEvents.createdAt))
      : [];
    const unlinked = await this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        className: classes.name,
        status: students.status,
        familyId: students.familyId,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(eq(students.tenantId, tenantId))
      .orderBy(students.name);
    return {
      ...family,
      history,
      linkableStudents: unlinked.filter((row) => row.familyId !== id),
    };
  }

  async createFamily(tenantId: string, body: Record<string, unknown>) {
    const values = await this.familyValues(tenantId, body);
    const [row] = await this.db.insert(families).values(values).returning();
    await this.replaceGuardians(tenantId, row.id, body, values);
    return this.getFamily(tenantId, row.id);
  }

  async updateFamily(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireFamily(tenantId, id);
    const patch = this.familyPatch(body);
    if (Object.keys(patch).length) {
      const [row] = await this.db
        .update(families)
        .set({ ...patch, updatedAt: new Date() })
        .where(and(eq(families.id, id), eq(families.tenantId, tenantId)))
        .returning();
      if (!row) throw new NotFoundException("Family not found");
    }
    if (body.guardians !== undefined || body.fatherName !== undefined || body.motherName !== undefined || body.guardianName !== undefined) {
      const current = await this.requireFamilyRow(tenantId, id);
      await this.replaceGuardians(tenantId, id, body, current);
    }
    return this.getFamily(tenantId, id);
  }

  async deactivateFamily(tenantId: string, id: string, actor: AuthUser, body: Record<string, unknown>) {
    const family = await this.requireFamilyRow(tenantId, id);
    const reason = required(body.reason, "Deactivation reason");
    if (family.status === "inactive") throw new BadRequestException("This family is already deactivated");
    await this.db
      .update(families)
      .set({
        status: "inactive",
        deactivatedAt: new Date(),
        deactivateReason: reason,
        deactivatedBy: actor.id,
        updatedAt: new Date(),
      })
      .where(and(eq(families.id, id), eq(families.tenantId, tenantId)));
    await this.recordFamilyStatus(tenantId, id, "deactivated", reason, actor);
    return this.getFamily(tenantId, id);
  }

  async reactivateFamily(tenantId: string, id: string, actor: AuthUser) {
    const family = await this.requireFamilyRow(tenantId, id);
    if (family.status !== "inactive") throw new BadRequestException("This family is not manually deactivated");
    await this.db
      .update(families)
      .set({
        status: "active",
        deactivatedAt: null,
        deactivateReason: null,
        deactivatedBy: null,
        updatedAt: new Date(),
      })
      .where(and(eq(families.id, id), eq(families.tenantId, tenantId)));
    await this.recordFamilyStatus(tenantId, id, "reactivated", null, actor);
    return this.getFamily(tenantId, id);
  }

  async linkFamilyStudents(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireFamily(tenantId, id);
    const ids = Array.isArray(body.studentIds)
      ? body.studentIds.filter((item): item is string => typeof item === "string" && item.trim().length > 0)
      : typeof body.studentId === "string" && body.studentId.trim()
        ? [body.studentId.trim()]
        : [];
    if (!ids.length) throw new BadRequestException("Select at least one student to link");
    for (const studentId of ids) {
      const [student] = await this.db
        .select({ id: students.id, status: students.status })
        .from(students)
        .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
        .limit(1);
      if (!student) throw new NotFoundException("Student not found");
      await this.db.update(students).set({ familyId: id }).where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)));
    }
    return this.getFamily(tenantId, id);
  }

  async unlinkFamilyStudent(tenantId: string, id: string, studentId: string) {
    await this.requireFamily(tenantId, id);
    const [student] = await this.db
      .select({ id: students.id, familyId: students.familyId, status: students.status })
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
      .limit(1);
    if (!student) throw new NotFoundException("Student not found");
    if (student.familyId !== id) throw new BadRequestException("That student is not linked to this family");
    await this.db.update(students).set({ familyId: null }).where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)));
    return this.getFamily(tenantId, id);
  }

  async deleteFamily(tenantId: string, id: string) {
    const [linked] = await this.db
      .select({ total: count() })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), eq(students.familyId, id)));
    if (Number(linked?.total ?? 0) > 0) {
      throw new BadRequestException("Unlink or keep students on record and deactivate the family instead of deleting it.");
    }
    const result = await this.db
      .delete(families)
      .where(and(eq(families.id, id), eq(families.tenantId, tenantId)))
      .returning({ id: families.id });
    if (!result.length) throw new NotFoundException("Family not found");
    return { ok: true };
  }

  async studentMeta(tenantId: string) {
    const settings = await this.admissionSettings(tenantId);
    const [last] = await this.db
      .select({ registrationNo: students.registrationNo })
      .from(students)
      .where(eq(students.tenantId, tenantId))
      .orderBy(desc(students.createdAt))
      .limit(1);
    return { lastRegistration: last?.registrationNo ?? null, settings };
  }

  async saveAdmissionSettings(tenantId: string, body: Record<string, unknown>) {
    const allowed = [
      "photoUrl",
      "smsPhone",
      "dateOfBirth",
      "birthId",
      "orphan",
      "gender",
      "caste",
      "osc",
      "identificationMark",
      "previousSchool",
      "religion",
      "bloodGroup",
      "previousId",
      "familyId",
      "disease",
      "note",
      "siblings",
      "address",
      "father",
      "mother",
    ];
    const hiddenFields = Array.isArray(body.hiddenFields)
      ? body.hiddenFields.filter((item): item is string => typeof item === "string" && allowed.includes(item))
      : [];
    if (!tableReady(admissionFormSettings)) {
      throw new ServiceUnavailableException("Admission form settings are not available. Restart the API after a database rebuild.");
    }
    await this.admissionSettings(tenantId);
    const [row] = await this.db
      .update(admissionFormSettings)
      .set({ hiddenFields, updatedAt: new Date() })
      .where(eq(admissionFormSettings.tenantId, tenantId))
      .returning();
    return row;
  }

  async importStudents(tenantId: string, body: Record<string, unknown>) {
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (!rows.length) throw new BadRequestException("Upload at least one student row.");
    if (rows.length > 200) throw new BadRequestException("Import up to 200 students at a time.");
    const rooms = await this.db.select({ id: classes.id, name: classes.name }).from(classes).where(eq(classes.tenantId, tenantId));
    const byClass = new Map(rooms.map((room) => [room.name.trim().toLowerCase(), room.id]));
    const familyRows = await this.listFamilies(tenantId);
    const byFamily = new Map(familyRows.map((family) => [family.name.trim().toLowerCase(), family.id]));
    const categoryRows = await this.db
      .select({ id: studentCategories.id, name: studentCategories.name })
      .from(studentCategories)
      .where(eq(studentCategories.tenantId, tenantId));
    const byCategory = new Map(categoryRows.map((item) => [item.name.trim().toLowerCase(), item.id]));
    const formClassId = optional(body.classId);
    const formSectionId = optional(body.sectionId);
    const formSession = optional(body.academicSession);
    const seenRoll = new Set<string>();
    const seenGuardian = new Set<string>();
    const created: string[] = [];
    const errors: Array<{ row: number; message: string }> = [];
    for (const [index, item] of rows.entries()) {
      if (!item || typeof item !== "object") {
        errors.push({ row: index + 1, message: "Row is empty." });
        continue;
      }
      const row = this.normalizeImportRow(item as Record<string, unknown>);
      const className = typeof row.className === "string" ? row.className.trim() : "";
      const classId =
        formClassId ??
        (typeof row.classId === "string" && row.classId.trim() ? row.classId.trim() : byClass.get(className.toLowerCase()));
      if (!classId) {
        errors.push({ row: index + 1, message: className ? `Class "${className}" was not found.` : "Class is required." });
        continue;
      }
      const sectionId = formSectionId ?? optional(row.sectionId);
      const rollKey = `${classId}:${sectionId ?? ""}:${String(row.rollNo ?? "").trim().toLowerCase()}`;
      if (row.rollNo && seenRoll.has(rollKey)) {
        errors.push({ row: index + 1, message: "Duplicate Roll Number in this section was skipped." });
        continue;
      }
      if (row.rollNo) seenRoll.add(rollKey);
      const guardianKey = `${String(row.guardianEmail ?? "").trim().toLowerCase()}|${String(row.guardianPhone ?? "").trim()}`;
      if ((row.guardianEmail || row.guardianPhone) && seenGuardian.has(guardianKey)) {
        errors.push({ row: index + 1, message: "Duplicate Guardian email & Guardian Phone was skipped." });
        continue;
      }
      if (row.guardianEmail || row.guardianPhone) seenGuardian.add(guardianKey);
      const familyName = typeof row.familyName === "string" ? row.familyName.trim() : "";
      const familyId = typeof row.familyId === "string" && row.familyId.trim() ? row.familyId.trim() : familyName ? byFamily.get(familyName.toLowerCase()) : undefined;
      const categoryName = typeof row.categoryName === "string" ? row.categoryName.trim() : typeof row.category === "string" ? row.category.trim() : "";
      const categoryId =
        typeof row.categoryId === "string" && row.categoryId.trim()
          ? row.categoryId.trim()
          : categoryName
            ? byCategory.get(categoryName.toLowerCase())
            : undefined;
      try {
        const saved = await this.createStudent(tenantId, {
          ...row,
          classId,
          sectionId: sectionId ?? "",
          academicSession: formSession ?? row.academicSession,
          familyId: familyId ?? "",
          categoryId: categoryId ?? "",
          admissionDate: this.importDate(row.admissionDate) ?? row.admissionDate,
          dateOfBirth: this.importDate(row.dateOfBirth) ?? row.dateOfBirth,
        });
        if (saved?.id) created.push(saved.id);
      } catch (error) {
        errors.push({
          row: index + 1,
          message: error instanceof Error ? error.message : "Could not import this student.",
        });
      }
    }
    return { created: created.length, errors };
  }

  private normalizeImportRow(row: Record<string, unknown>) {
    const firstName = optional(row.firstName) ?? optional(row.first_name);
    const lastName = optional(row.lastName) ?? optional(row.last_name);
    const name = optional(row.name) ?? [firstName, lastName].filter(Boolean).join(" ");
    const genderRaw = String(row.gender ?? "").trim().toLowerCase();
    const gender = genderRaw === "1" || genderRaw === "m" || genderRaw === "male" ? "male" : genderRaw === "2" || genderRaw === "f" || genderRaw === "female" ? "female" : genderRaw === "3" || genderRaw === "other" || genderRaw === "others" ? "other" : optional(row.gender);
    const bloodMap: Record<string, string> = { "9": "A+", "10": "O+", "11": "B+", "12": "AB+", "13": "A-", "14": "O-", "15": "B-", "16": "AB-" };
    const religionMap: Record<string, string> = { "4": "Islam", "5": "Hinduism", "6": "Sikhism", "7": "Buddhism", "8": "Protestantism" };
    const bloodRaw = String(row.bloodGroup ?? row.blood_group ?? "").trim();
    const religionRaw = String(row.religion ?? "").trim();
    const relationRaw = String(row.guardianRelation ?? row.relation ?? "").trim().toUpperCase();
    const guardianRelation = relationRaw === "F" ? "father" : relationRaw === "M" ? "mother" : relationRaw === "O" ? "other" : optional(row.guardianRelation);
    return {
      ...row,
      firstName,
      lastName,
      name,
      rollNo: optional(row.rollNo) ?? optional(row.roll_no) ?? optional(row.roll),
      email: optional(row.email) ?? optional(row.emailAddress),
      smsPhone: optional(row.smsPhone) ?? optional(row.phone) ?? optional(row.phoneNumber),
      gender,
      bloodGroup: bloodMap[bloodRaw] ?? optional(row.bloodGroup),
      religion: religionMap[religionRaw] ?? optional(row.religion),
      guardianRelation,
      guardianPhone: optional(row.guardianPhone) ?? optional(row.guardian_phone),
      guardianEmail: optional(row.guardianEmail) ?? optional(row.guardian_email),
      fatherName: optional(row.fatherName),
      fatherMobile: optional(row.fatherMobile) ?? optional(row.fatherPhone),
      fatherOccupation: optional(row.fatherOccupation),
    } as Record<string, unknown>;
  }

  private importDate(value: unknown) {
    if (typeof value !== "string") return null;
    const trimmed = value.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
    const match = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
    if (!match) return null;
    const first = Number(match[1]);
    const second = Number(match[2]);
    const year = match[3];
    const dayFirst = first > 12;
    const month = dayFirst ? second : first;
    const day = dayFirst ? first : second;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  private async admissionSettings(tenantId: string) {
    const fallback = { tenantId, hiddenFields: [] as string[], updatedAt: new Date() };
    if (!tableReady(admissionFormSettings)) return fallback;
    try {
      const [existing] = await this.db
        .select()
        .from(admissionFormSettings)
        .where(eq(admissionFormSettings.tenantId, tenantId))
        .limit(1);
      if (existing) return existing;
      const [created] = await this.db.insert(admissionFormSettings).values({ tenantId }).returning();
      return created ?? fallback;
    } catch (error) {
      if (schemaUnavailable(error)) return fallback;
      throw error;
    }
  }

  async basicList(tenantId: string) {
    const settings = await this.listSettings(tenantId);
    const [institute] = await this.db
      .select({ currencySymbol: institutes.currencySymbol })
      .from(institutes)
      .where(eq(institutes.tenantId, tenantId))
      .limit(1);
    const people = await this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        fatherName: students.fatherName,
        classId: students.classId,
        className: classes.name,
        status: students.status,
        smsPhone: students.smsPhone,
        fatherMobile: students.fatherMobile,
        motherMobile: students.motherMobile,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(eq(students.tenantId, tenantId))
      .orderBy(asc(students.registrationNo));
    const dues = await this.db
      .select({
        studentId: feePayments.studentId,
        due: feePayments.due,
        paidOn: feePayments.paidOn,
        createdAt: feePayments.createdAt,
      })
      .from(feePayments)
      .where(eq(feePayments.tenantId, tenantId))
      .orderBy(desc(feePayments.paidOn), desc(feePayments.createdAt));
    const dueByStudent = new Map<string, number>();
    for (const row of dues) {
      if (dueByStudent.has(row.studentId)) continue;
      dueByStudent.set(row.studentId, Number(row.due));
    }
    return {
      settings,
      symbol: institute?.currencySymbol || "$",
      rows: people.map((student) => {
        const remaining = dueByStudent.get(student.id);
        return {
          id: student.id,
          registrationNo: student.registrationNo,
          name: student.name,
          fatherName: student.fatherName,
          classId: student.classId,
          className: student.className,
          status: student.status,
          feeRemaining: remaining != null && remaining > 0 ? remaining.toFixed(2) : null,
          phone: student.smsPhone || student.fatherMobile || student.motherMobile,
        };
      }),
    };
  }

  async saveListSettings(tenantId: string, body: Record<string, unknown>) {
    const allowed = ["sr", "registrationNo", "name", "fatherName", "className", "feeRemaining", "phone"];
    const hiddenColumns = Array.isArray(body.hiddenColumns)
      ? body.hiddenColumns.filter((item): item is string => typeof item === "string" && allowed.includes(item))
      : [];
    const pageSize = [10, 25, 50, 100].includes(Number(body.pageSize)) ? Number(body.pageSize) : 10;
    if (!tableReady(studentListSettings)) {
      throw new ServiceUnavailableException("List settings are not available. Restart the API after a database rebuild.");
    }
    await this.listSettings(tenantId);
    const [row] = await this.db
      .update(studentListSettings)
      .set({ hiddenColumns, pageSize, updatedAt: new Date() })
      .where(eq(studentListSettings.tenantId, tenantId))
      .returning();
    return row;
  }

  async logListPrint(tenantId: string, userId: string, body: Record<string, unknown>) {
    const rowCount = Number(body.rowCount);
    const classId = typeof body.classId === "string" && body.classId.trim() ? body.classId.trim() : null;
    if (!tableReady(studentListPrints)) return { id: null, tenantId, classId, rowCount: Number.isFinite(rowCount) ? Math.round(rowCount) : 0, printedBy: userId };
    try {
      const [row] = await this.db
        .insert(studentListPrints)
        .values({
          tenantId,
          classId,
          rowCount: Number.isFinite(rowCount) && rowCount >= 0 ? Math.round(rowCount) : 0,
          printedBy: userId,
        })
        .returning();
      return row;
    } catch (error) {
      if (schemaUnavailable(error)) return { id: null, tenantId, classId, rowCount: Number.isFinite(rowCount) ? Math.round(rowCount) : 0, printedBy: userId };
      throw error;
    }
  }

  private async listSettings(tenantId: string) {
    const fallback = { tenantId, hiddenColumns: [] as string[], pageSize: 10, updatedAt: new Date() };
    if (!tableReady(studentListSettings)) return fallback;
    try {
      const [existing] = await this.db.select().from(studentListSettings).where(eq(studentListSettings.tenantId, tenantId)).limit(1);
      if (existing) return existing;
      const [created] = await this.db.insert(studentListSettings).values({ tenantId }).returning();
      return created ?? fallback;
    } catch (error) {
      if (schemaUnavailable(error)) return fallback;
      throw error;
    }
  }

  async infoReport(tenantId: string) {
    const [institute] = await this.db
      .select({ timezone: institutes.timezone })
      .from(institutes)
      .where(eq(institutes.tenantId, tenantId))
      .limit(1);
    const today = new Intl.DateTimeFormat("en-CA", {
      timeZone: institute?.timezone || "UTC",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const rows = await this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        fatherName: students.fatherName,
        className: classes.name,
        sectionName: academicSections.name,
        categoryName: studentCategories.name,
        discountType: students.discountType,
        discountPercent: students.discountPercent,
        discountAmount: students.discountAmount,
        discountReason: students.discountReason,
        admissionDate: students.admissionDate,
        dateOfBirth: students.dateOfBirth,
        gender: students.gender,
        birthId: students.birthId,
        religion: students.religion,
        caste: students.caste,
        status: students.status,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .leftJoin(academicSections, eq(academicSections.id, students.sectionId))
      .leftJoin(studentCategories, eq(studentCategories.id, students.categoryId))
      .where(eq(students.tenantId, tenantId))
      .orderBy(asc(students.name));
    const people = rows.map((row) => ({
      id: row.id,
      registrationNo: row.registrationNo,
      name: row.name,
      fatherName: row.fatherName,
      className: row.className || "",
      sectionName: row.sectionName || "",
      categoryName: row.categoryName || "",
      discount: discountLabel(row),
      admissionDate: calendarDay(row.admissionDate) ?? "",
      dateOfBirth: calendarDay(row.dateOfBirth),
      age: ageInYears(row.dateOfBirth, today),
      gender: row.gender,
      birthId: row.birthId,
      religion: row.religion,
      caste: row.caste,
      status: row.status,
    }));
    return {
      total: people.length,
      active: people.filter((row) => row.status === "active").length,
      inactive: people.filter((row) => row.status === "inactive").length,
      classes: new Set(rows.map((row) => row.className)).size,
      rows: people,
    };
  }

  async contactReport(tenantId: string) {
    const rows = await this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        className: classes.name,
        fatherName: students.fatherName,
        fatherNationalId: students.fatherNationalId,
        fatherEducation: students.fatherEducation,
        fatherMobile: students.fatherMobile,
        fatherOccupation: students.fatherOccupation,
        fatherProfession: students.fatherProfession,
        fatherIncome: students.fatherIncome,
        motherName: students.motherName,
        motherNationalId: students.motherNationalId,
        motherEducation: students.motherEducation,
        motherMobile: students.motherMobile,
        motherOccupation: students.motherOccupation,
        motherProfession: students.motherProfession,
        motherIncome: students.motherIncome,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(eq(students.tenantId, tenantId))
      .orderBy(asc(students.name));
    const hasMobile = (value: string | null) => Boolean(value?.trim());
    return {
      total: rows.length,
      fathersWithMobile: rows.filter((row) => hasMobile(row.fatherMobile)).length,
      mothersWithMobile: rows.filter((row) => hasMobile(row.motherMobile)).length,
      classes: new Set(rows.map((row) => row.className)).size,
      rows,
    };
  }

  listStudents(tenantId: string) {
    return this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        admissionDate: students.admissionDate,
        dateOfBirth: students.dateOfBirth,
        gender: students.gender,
        rollNo: students.rollNo,
        academicSession: students.academicSession,
        categoryId: students.categoryId,
        categoryName: studentCategories.name,
        classId: students.classId,
        sectionId: students.sectionId,
        className: classes.name,
        sectionName: academicSections.name,
        discountPercent: students.discountPercent,
        discountType: students.discountType,
        discountAmount: students.discountAmount,
        discountReason: students.discountReason,
        status: students.status,
        smsPhone: students.smsPhone,
        fatherName: students.fatherName,
        photoUrl: students.photoUrl,
        portalUsername: students.portalUsername,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .leftJoin(academicSections, eq(academicSections.id, students.sectionId))
      .leftJoin(studentCategories, eq(studentCategories.id, students.categoryId))
      .where(eq(students.tenantId, tenantId))
      .orderBy(asc(students.registrationNo));
  }

  async lookupStudents(tenantId: string, q: string) {
    const query = q.trim().toLowerCase();
    if (!query) return [];
    const rows = await this.listStudents(tenantId);
    return rows
      .filter((row) => {
        const name = row.name.toLowerCase();
        const registration = row.registrationNo.toLowerCase();
        return name.startsWith(query) || registration.startsWith(query) || name.includes(query) || registration.includes(query);
      })
      .sort((left, right) => {
        const rank = (name: string, registration: string) => {
          if (name.startsWith(query) || registration.startsWith(query)) return 0;
          return 1;
        };
        const delta = rank(left.name.toLowerCase(), left.registrationNo.toLowerCase()) - rank(right.name.toLowerCase(), right.registrationNo.toLowerCase());
        if (delta !== 0) return delta;
        return left.name.localeCompare(right.name);
      })
      .slice(0, 8)
      .map((row) => ({
        id: row.id,
        name: row.name,
        registrationNo: row.registrationNo,
        className: row.className,
        admissionDate: row.admissionDate,
        status: row.status,
        photoUrl: row.photoUrl,
        portalUsername: row.portalUsername,
      }));
  }

  async promotionList(tenantId: string) {
    const settings = await this.promoteSettings(tenantId);
    const rows = await this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        classId: students.classId,
        className: classes.name,
        sectionId: students.sectionId,
        rollNo: students.rollNo,
        academicSession: students.academicSession,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(students.tenantId, tenantId), eq(students.status, "active")))
      .orderBy(asc(students.registrationNo));
    return { settings, rows };
  }

  async savePromoteSettings(tenantId: string, body: Record<string, unknown>) {
    const pageSize = [10, 25, 50, 100].includes(Number(body.pageSize)) ? Number(body.pageSize) : 25;
    if (!tableReady(studentPromoteSettings)) {
      throw new ServiceUnavailableException("Promote settings are not available. Restart the API after a database rebuild.");
    }
    await this.promoteSettings(tenantId);
    const [row] = await this.db
      .update(studentPromoteSettings)
      .set({ pageSize, updatedAt: new Date() })
      .where(eq(studentPromoteSettings.tenantId, tenantId))
      .returning();
    return row;
  }

  async promoteStudents(tenantId: string, userId: string, body: Record<string, unknown>) {
    const fallbackClassId =
      typeof body.classId === "string" && body.classId.trim()
        ? body.classId.trim()
        : typeof body.targetClassId === "string"
          ? body.targetClassId.trim()
          : "";
    const academicSession =
      typeof body.academicSession === "string" && body.academicSession.trim() ? body.academicSession.trim() : "";
    const fallbackSectionId = typeof body.sectionId === "string" && body.sectionId.trim() ? body.sectionId.trim() : "";
    const parsedMoves = Array.isArray(body.moves)
      ? body.moves.flatMap((item) => {
          if (!item || typeof item !== "object") return [];
          const row = item as Record<string, unknown>;
          const studentId = typeof row.studentId === "string" ? row.studentId.trim() : "";
          if (!studentId) return [];
          const classId = typeof row.classId === "string" && row.classId.trim() ? row.classId.trim() : fallbackClassId;
          const sectionId = typeof row.sectionId === "string" ? row.sectionId.trim() : fallbackSectionId;
          return [{ studentId, classId, sectionId }];
        })
      : [];
    const studentIds = [
      ...new Set(
        (parsedMoves.length
          ? parsedMoves.map((row) => row.studentId)
          : Array.isArray(body.studentIds)
            ? body.studentIds
            : []
        ).filter((id): id is string => typeof id === "string" && id.trim().length > 0),
      ),
    ];
    if (!studentIds.length) throw new BadRequestException("Select students to promote.");
    const moveByStudent = new Map(parsedMoves.map((row) => [row.studentId, row]));
    const rooms = await this.db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(eq(classes.tenantId, tenantId));
    const roomById = new Map(rooms.map((row) => [row.id, row]));

    const people = await this.db
      .select({
        id: students.id,
        classId: students.classId,
        sectionId: students.sectionId,
        academicSession: students.academicSession,
        status: students.status,
        name: students.name,
      })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), inArray(students.id, studentIds)));
    if (people.length !== studentIds.length) throw new NotFoundException("Student not found");
    if (people.some((student) => student.status !== "active")) {
      throw new BadRequestException("Inactive students are not promoted.");
    }

    const plans = people.map((student) => {
      const move = moveByStudent.get(student.id);
      const classId = move?.classId || fallbackClassId;
      if (!classId || !roomById.has(classId)) throw new BadRequestException("Choose a valid target class.");
      return {
        student,
        classId,
        sectionId: move?.sectionId || fallbackSectionId || null,
        className: roomById.get(classId)?.name ?? "",
      };
    });

    const changing = plans.filter(
      (plan) =>
        plan.student.classId !== plan.classId ||
        (plan.sectionId && plan.student.sectionId !== plan.sectionId) ||
        (academicSession && plan.student.academicSession !== academicSession),
    );
    if (!changing.length) {
      return { updated: 0, skipped: people.length, targetClass: plans[0]?.className ?? "" };
    }

    await this.db.transaction(async (tx) => {
      for (const plan of changing) {
        await tx
          .update(students)
          .set({
            classId: plan.classId,
            sectionId: plan.sectionId,
            ...(academicSession ? { academicSession } : {}),
          })
          .where(and(eq(students.id, plan.student.id), eq(students.tenantId, tenantId)));
        if (tableReady(studentPromotions) && plan.student.classId !== plan.classId) {
          try {
            await tx.insert(studentPromotions).values({
              tenantId,
              studentId: plan.student.id,
              fromClassId: plan.student.classId,
              toClassId: plan.classId,
              promotedBy: userId,
            });
          } catch (error) {
            if (!schemaUnavailable(error)) throw error;
          }
        }
      }
    });

    const names = [...new Set(changing.map((plan) => plan.className))];
    return {
      updated: changing.length,
      skipped: people.length - changing.length,
      targetClass: names.join(", "),
    };
  }

  private async promoteSettings(tenantId: string) {
    const fallback = { tenantId, pageSize: 25, updatedAt: new Date() };
    if (!tableReady(studentPromoteSettings)) return fallback;
    try {
      const [existing] = await this.db
        .select()
        .from(studentPromoteSettings)
        .where(eq(studentPromoteSettings.tenantId, tenantId))
        .limit(1);
      if (existing) return existing;
      const [created] = await this.db.insert(studentPromoteSettings).values({ tenantId }).returning();
      return created ?? fallback;
    } catch (error) {
      if (schemaUnavailable(error)) return fallback;
      throw error;
    }
  }

  async studentIdCards(tenantId: string) {
    const settings = await this.idCardSettings(tenantId, "student");
    const [institute] = await this.db
      .select({
        name: institutes.name,
        logoUrl: institutes.logoUrl,
        dateFormat: institutes.dateFormat,
        website: institutes.website,
      })
      .from(institutes)
      .where(eq(institutes.tenantId, tenantId))
      .limit(1);
    const rows = await this.db
      .select({
        id: students.id,
        name: students.name,
        registrationNo: students.registrationNo,
        classId: students.classId,
        className: classes.name,
        admissionDate: students.admissionDate,
        photoUrl: students.photoUrl,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(students.tenantId, tenantId), eq(students.status, "active")))
      .orderBy(asc(students.name));
    const cards = await Promise.all(
      rows.map(async (row) => {
        const qrPayload = `nepatronix:student:${tenantId}:${row.registrationNo}`;
        return {
          ...row,
          admissionLabel: this.cardDate(row.admissionDate),
          barcodeDataUrl: settings.showBarcode ? barcodeDataUrl(row.registrationNo) : null,
          qrDataUrl: settings.showQr ? await QRCode.toDataURL(qrPayload, { margin: 0, width: 140 }) : null,
        };
      }),
    );
    return { settings, institute: institute ?? null, cards };
  }

  async saveIdCardSettings(tenantId: string, kind: "student" | "employee", body: Record<string, unknown>) {
    const styles = ["default", "1", "2", "3", "4"];
    const style = styles.includes(String(body.style)) ? String(body.style) : "default";
    const current = await this.idCardSettings(tenantId, kind);
    const next = {
      style,
      showBarcode: body.showBarcode === undefined ? current.showBarcode : body.showBarcode === true || body.showBarcode === "true",
      showQr: body.showQr === undefined ? current.showQr : body.showQr === true || body.showQr === "true",
      showPhoto: body.showPhoto === undefined ? current.showPhoto : body.showPhoto === true || body.showPhoto === "true",
      updatedAt: new Date(),
    };
    await this.db
      .update(idCardSettings)
      .set(next)
      .where(and(eq(idCardSettings.tenantId, tenantId), eq(idCardSettings.kind, kind)));
    return { ...current, ...next };
  }

  async logIdCardPrint(tenantId: string, userId: string, kind: "student" | "employee", body: Record<string, unknown>) {
    const settings = await this.idCardSettings(tenantId, kind);
    const style = typeof body.style === "string" ? body.style : settings.style;
    const cardCount = Number(body.cardCount);
    const [row] = await this.db
      .insert(idCardPrints)
      .values({
        tenantId,
        kind,
        style,
        cardCount: Number.isFinite(cardCount) && cardCount >= 0 ? Math.round(cardCount) : 0,
        printedBy: userId,
      })
      .returning();
    return row;
  }

  private async idCardSettings(tenantId: string, kind: "student" | "employee") {
    const [existing] = await this.db
      .select()
      .from(idCardSettings)
      .where(and(eq(idCardSettings.tenantId, tenantId), eq(idCardSettings.kind, kind)))
      .limit(1);
    if (existing) return existing;
    const [created] = await this.db.insert(idCardSettings).values({ tenantId, kind }).returning();
    return created;
  }

  private cardDate(value: string) {
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) return value;
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
      new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]))),
    );
  }

  async listStudentLogins(tenantId: string) {
    const settings = await this.loginSettings(tenantId);
    const rows = await this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        classId: students.classId,
        className: classes.name,
        username: students.portalUsername,
        hasPassword: sql<boolean>`${students.portalPasswordHash} is not null`,
        passwordSetAt: students.portalPasswordSetAt,
        phone: students.smsPhone,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(eq(students.tenantId, tenantId))
      .orderBy(asc(students.registrationNo));
    return {
      settings,
      rows: rows.map((row) => ({
        ...row,
        hasPassword: Boolean(row.hasPassword),
        phone: row.phone,
      })),
    };
  }

  async saveLoginSettings(tenantId: string, body: Record<string, unknown>) {
    const allowed = ["id", "name", "className", "username", "password", "actions"];
    const hiddenColumns = Array.isArray(body.hiddenColumns)
      ? body.hiddenColumns.filter((item): item is string => typeof item === "string" && allowed.includes(item))
      : [];
    const pageSize = [10, 25, 50, 100].includes(Number(body.pageSize)) ? Number(body.pageSize) : 10;
    await this.loginSettings(tenantId);
    const [row] = await this.db
      .update(studentLoginSettings)
      .set({ hiddenColumns, pageSize, updatedAt: new Date() })
      .where(eq(studentLoginSettings.tenantId, tenantId))
      .returning();
    return row;
  }

  private async loginSettings(tenantId: string) {
    const fallback = { tenantId, hiddenColumns: [] as string[], pageSize: 10, updatedAt: new Date() };
    if (!tableReady(studentLoginSettings)) return fallback;
    try {
      const [existing] = await this.db.select().from(studentLoginSettings).where(eq(studentLoginSettings.tenantId, tenantId)).limit(1);
      if (existing) return existing;
      const [created] = await this.db.insert(studentLoginSettings).values({ tenantId }).returning();
      return created ?? fallback;
    } catch (error) {
      if (schemaUnavailable(error)) return fallback;
      throw error;
    }
  }

  async portalLogin(tenantId: string, id: string) {
    const student = await this.requirePortalStudent(tenantId, id);
    return {
      id: student.id,
      name: student.name,
      username: student.portalUsername,
      phone: student.smsPhone || student.fatherMobile,
      password: null,
      passwordNote: student.portalUsername
        ? "This password was shown once and is not stored."
        : "Save a username, then reset the password. It is shown once.",
    };
  }

  async savePortalUsername(tenantId: string, id: string, body: Record<string, unknown>) {
    const student = await this.requirePortalStudent(tenantId, id);
    const username = required(body.username, "Username").trim();
    if (!/^[a-zA-Z0-9]{1,32}$/.test(username)) throw new BadRequestException("Use 1 to 32 letters or numbers");
    const [studentClash] = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), sql`lower(${students.portalUsername}) = ${username.toLowerCase()}`))
      .limit(1);
    if (studentClash && studentClash.id !== id) throw new ConflictException("That username is already used.");
    const [staffClash] = await this.db
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.tenantId, tenantId), sql`lower(${employees.portalUsername}) = ${username.toLowerCase()}`))
      .limit(1);
    if (staffClash) throw new ConflictException("That username is already used.");
    const supplied = typeof body.password === "string" ? body.password.trim() : "";
    let password: string | null = null;
    let passwordHash: string | undefined;
    if (supplied) {
      if (supplied.length < 6 || supplied.length > 64) throw new BadRequestException("Password must be 6 to 64 characters");
      passwordHash = hashPassword(supplied);
      password = supplied;
    } else if (!student.portalPasswordHash) {
      password = this.oneTimePortalPassword();
      passwordHash = hashPassword(password);
    }
    await this.db
      .update(students)
      .set({
        portalUsername: username,
        ...(passwordHash ? { portalPasswordHash: passwordHash, portalPasswordSetAt: new Date() } : {}),
      })
      .where(and(eq(students.id, id), eq(students.tenantId, tenantId)));
    return {
      username,
      password,
      hasPassword: true,
      passwordNote: password
        ? "This password is shown once. It is not stored in plain text."
        : "Username saved. The password was not changed.",
    };
  }

  async resetPortalPassword(tenantId: string, id: string) {
    const student = await this.requirePortalStudent(tenantId, id);
    if (!student.portalUsername) throw new BadRequestException("Save a username before resetting the password.");
    const password = this.oneTimePortalPassword();
    await this.db
      .update(students)
      .set({ portalPasswordHash: hashPassword(password), portalPasswordSetAt: new Date() })
      .where(and(eq(students.id, id), eq(students.tenantId, tenantId)));
    return {
      username: student.portalUsername,
      password,
      passwordNote: "This password is shown once. It is not stored and is left out of the next SMS unless you reset it again.",
    };
  }

  private oneTimePortalPassword() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    return [...randomBytes(12)].map((byte) => alphabet[byte % alphabet.length]).join("");
  }

  async sendPortalSms(tenantId: string, id: string, body: Record<string, unknown>) {
    const student = await this.requirePortalStudent(tenantId, id);
    if (!student.portalUsername) throw new BadRequestException("Save a username before sending the login.");
    const phone = student.smsPhone || student.fatherMobile;
    if (!phone) throw new BadRequestException("This student has no SMS phone.");
    const supplied = typeof body.password === "string" ? body.password : "";
    let includesPassword = false;
    if (supplied) {
      if (!student.portalPasswordHash || !verifyPassword(supplied, student.portalPasswordHash)) {
        throw new BadRequestException("That password is not the current portal password.");
      }
      includesPassword = true;
    }
    const [institute] = await this.db.select({ name: institutes.name }).from(institutes).where(eq(institutes.tenantId, tenantId)).limit(1);
    const text = includesPassword
      ? `Portal login for ${student.name}. Username ${student.portalUsername}. Password ${supplied}. ${institute?.name ?? ""}`.trim()
      : `Portal login for ${student.name}. Username ${student.portalUsername}. ${institute?.name ?? ""}`.trim();
    const [opted] = await this.db
      .select({ id: smsOptOuts.id })
      .from(smsOptOuts)
      .where(and(eq(smsOptOuts.tenantId, tenantId), eq(smsOptOuts.phone, phone)))
      .limit(1);
    if (opted) {
      await this.db.insert(smsMessages).values({ tenantId, phone, body: text, kind: "login", status: "opted_out" });
      return { phone, status: "opted_out", balance: null, includesPassword };
    }
    const [account] = await this.db.select().from(smsAccounts).where(eq(smsAccounts.tenantId, tenantId)).limit(1);
    const balance = account?.balance ?? 100;
    if (!account) await this.db.insert(smsAccounts).values({ tenantId });
    if (balance < 1) throw new BadRequestException("SMS balance is empty");
    await this.db.update(smsAccounts).set({ balance: balance - 1 }).where(eq(smsAccounts.tenantId, tenantId));
    await this.db.insert(smsMessages).values({ tenantId, phone, body: text, kind: "login", status: "not_sent" });
    return { phone, status: "not_sent", balance: balance - 1, includesPassword };
  }

  async getStudent(tenantId: string, id: string) {
    return this.publicStudent(await this.loadStudent(tenantId, id));
  }

  async listChildren(user: AuthUser) {
    const ids = await linkedStudentIds(this.db, user);
    if (!ids.size) return [];
    return this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        classId: students.classId,
        className: classes.name,
        status: students.status,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(students.tenantId, user.tenantId), inArray(students.id, [...ids])))
      .orderBy(asc(students.registrationNo));
  }

  async meStudent(user: AuthUser) {
    if (user.role === "parent") {
      const children = await this.listChildren(user);
      if (!children[0]) throw new NotFoundException("No students are linked to this parent.");
      return children[0];
    }
    const tenantId = user.tenantId;
    const studentId = user.studentId;
    const name = user.name;
    const byId = studentId
      ? await this.db
          .select({
            id: students.id,
            registrationNo: students.registrationNo,
            name: students.name,
            classId: students.classId,
            className: classes.name,
            status: students.status,
          })
          .from(students)
          .innerJoin(classes, eq(classes.id, students.classId))
          .where(and(eq(students.tenantId, tenantId), eq(students.id, studentId)))
          .limit(1)
      : [];
    if (byId[0]) return byId[0];
    const needle = name.trim().toLowerCase();
    if (!needle) throw new NotFoundException("Student profile not linked");
    const [row] = await this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        classId: students.classId,
        className: classes.name,
        status: students.status,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(students.tenantId, tenantId), sql`lower(${students.name}) = ${needle}`))
      .limit(1);
    if (!row) throw new NotFoundException("Student profile not linked");
    return row;
  }

  async createStudent(tenantId: string, body: Record<string, unknown>) {
    const classId = required(body.classId, "Class");
    await this.requireClass(tenantId, classId);
    const familyId = optional(body.familyId);
    if (familyId) await this.requireFamily(tenantId, familyId);
    await this.resolveStudentCategory(tenantId, body.categoryId);
    const sectionId = await this.resolveStudentSection(tenantId, classId, body.sectionId);
    await this.ensureUniqueRoll(tenantId, classId, sectionId, optional(body.rollNo));
    try {
      const [row] = await this.db
        .insert(students)
        .values({ ...this.studentValues(tenantId, body, classId, familyId, sectionId), photoUrl: photo(body.photoUrl) ?? null })
        .returning();
      return this.publicStudent(row);
    } catch (error) {
      this.rethrowUnique(error, "This Registration No. Already Exists!");
    }
  }

  async updateStudent(tenantId: string, id: string, body: Record<string, unknown>) {
    const current = await this.loadStudent(tenantId, id);
    const payload = { ...current, ...body } as Record<string, unknown>;
    const classId = required(payload.classId, "Class");
    await this.requireClass(tenantId, classId);
    const familyId = optional(payload.familyId);
    if (familyId) await this.requireFamily(tenantId, familyId);
    await this.resolveStudentCategory(tenantId, payload.categoryId);
    const sectionId = await this.resolveStudentSection(tenantId, classId, payload.sectionId);
    await this.ensureUniqueRoll(tenantId, classId, sectionId, optional(payload.rollNo), id);
    const values = this.studentValues(tenantId, payload, classId, familyId, sectionId);
    const [row] = await this.db
      .update(students)
      .set({ ...values, registrationNo: current.registrationNo, tenantId, ...(photo(body.photoUrl) !== undefined ? { photoUrl: photo(body.photoUrl) } : {}) })
      .where(and(eq(students.id, id), eq(students.tenantId, tenantId)))
      .returning();
    return this.publicStudent(row);
  }

  private async loadStudent(tenantId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(students)
      .where(and(eq(students.id, id), eq(students.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Student not found");
    return row;
  }

  private publicStudent<T extends { portalPasswordHash?: string | null }>(row: T) {
    const { portalPasswordHash: _secret, ...safe } = row;
    return safe;
  }

  private async resolveStudentCategory(tenantId: string, value: unknown) {
    const categoryId = optional(value);
    if (!categoryId) return null;
    const [row] = await this.db
      .select({ id: studentCategories.id })
      .from(studentCategories)
      .where(and(eq(studentCategories.id, categoryId), eq(studentCategories.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new BadRequestException("Choose a valid student category.");
    return categoryId;
  }

  private async resolveStudentSection(tenantId: string, classId: string, value: unknown) {
    const sectionId = optional(value);
    if (!sectionId) return null;
    const [link] = await this.db
      .select({ id: classSectionAssignments.id })
      .from(classSectionAssignments)
      .where(
        and(
          eq(classSectionAssignments.tenantId, tenantId),
          eq(classSectionAssignments.classId, classId),
          eq(classSectionAssignments.sectionId, sectionId),
        ),
      )
      .limit(1);
    if (!link) throw new BadRequestException("Section is not linked to this class");
    return sectionId;
  }

  private async ensureUniqueRoll(tenantId: string, classId: string, sectionId: string | null, rollNo: string | null, exceptId?: string) {
    if (!rollNo || !sectionId) return;
    const [dup] = await this.db
      .select({ id: students.id })
      .from(students)
      .where(
        and(
          eq(students.tenantId, tenantId),
          eq(students.classId, classId),
          eq(students.sectionId, sectionId),
          eq(students.rollNo, rollNo),
        ),
      )
      .limit(1);
    if (dup && dup.id !== exceptId) throw new BadRequestException("This roll number is already used in the section.");
  }

  async deleteStudent(tenantId: string, id: string) {
    await this.getStudent(tenantId, id);
    await this.db.delete(students).where(and(eq(students.id, id), eq(students.tenantId, tenantId)));
    return { ok: true };
  }

  private studentValues(tenantId: string, body: Record<string, unknown>, classId: string, familyId: string | null, sectionId: string | null) {
    const discountType = body.discountType === "fixed" ? "fixed" : body.discountType === "percent" || body.discountType === undefined || body.discountType === "" ? "percent" : null;
    if (!discountType) throw new BadRequestException("Choose a discount type");
    const discountRaw = String(body.discountPercent ?? "0").trim() || "0";
    if (!/^\d+(?:\.\d{1,2})?$/.test(discountRaw)) {
      throw new BadRequestException("Discount percent must be between 0 and 100");
    }
    const discount = Number(discountRaw);
    if (discount > 100) {
      throw new BadRequestException("Discount percent must be between 0 and 100");
    }
    const fixed = Number(body.discountAmount ?? 0);
    if (!Number.isFinite(fixed) || fixed < 0) throw new BadRequestException("Discount amount must be zero or more");
    const reason = String(body.discountReason ?? "").trim();
    if (discountType === "fixed" && !reason) throw new BadRequestException("Enter a discount reason");
    const gender = optional(body.gender);
    if (gender && gender !== "male" && gender !== "female" && gender !== "other") {
      throw new BadRequestException("Gender must be male, female, or other");
    }
    const firstName = optional(body.firstName);
    const lastName = optional(body.lastName);
    const name = optional(body.name) ?? [firstName, lastName].filter(Boolean).join(" ");
    if (!name) throw new BadRequestException("Student name is required");
    const extra = this.admissionExtra(body.extra);
    const bloodGroup = optional(body.bloodGroup);
    const bloodGroups = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
    if (bloodGroup && !bloodGroups.includes(bloodGroup)) {
      throw new BadRequestException("Choose a valid blood group");
    }
    const orphan = optional(body.orphan);
    if (orphan && orphan !== "yes" && orphan !== "no") throw new BadRequestException("Orphan must be yes or no");
    const osc = optional(body.osc);
    if (osc && osc !== "yes" && osc !== "no") throw new BadRequestException("OSC must be yes or no");
    const categoryId = optional(body.categoryId);
    return {
      tenantId,
      registrationNo: required(body.registrationNo, "Registration number"),
      name,
      firstName,
      lastName,
      rollNo: optional(body.rollNo),
      email: optional(body.email),
      academicSession: optional(body.academicSession),
      guardianRelation: optional(body.guardianRelation),
      guardianName: optional(body.guardianName),
      guardianPhone: nepalMobile(body.guardianPhone, "Guardian phone"),
      guardianEmail: optional(body.guardianEmail),
      extra,
      admissionDate: required(body.admissionDate, "Admission date"),
      classId,
      sectionId,
      categoryId,
      familyId,
      discountPercent: discount.toFixed(2),
      discountType,
      discountAmount: discountType === "fixed" ? fixed.toFixed(2) : "0.00",
      discountReason: discountType === "fixed" ? reason : "",
      status: body.status === "inactive" ? ("inactive" as const) : ("active" as const),
      smsPhone: nepalMobile(body.smsPhone),
      dateOfBirth: optional(body.dateOfBirth),
      gender,
      identificationMark: optional(body.identificationMark),
      bloodGroup,
      disease: optional(body.disease),
      birthId: optional(body.birthId),
      caste: optional(body.caste),
      previousSchool: optional(body.previousSchool),
      previousId: optional(body.previousId),
      note: optional(body.note),
      orphan,
      osc,
      religion: optional(body.religion),
      siblings: optional(body.siblings),
      address: optional(body.address),
      fatherName: optional(body.fatherName),
      fatherEducation: optional(body.fatherEducation),
      fatherNationalId: optional(body.fatherNationalId),
      fatherMobile: nepalMobile(body.fatherMobile, "Father phone"),
      fatherOccupation: optional(body.fatherOccupation),
      fatherProfession: optional(body.fatherProfession),
      fatherIncome: optional(body.fatherIncome),
      motherName: optional(body.motherName),
      motherEducation: optional(body.motherEducation),
      motherNationalId: optional(body.motherNationalId),
      motherMobile: nepalMobile(body.motherMobile, "Mother phone"),
      motherOccupation: optional(body.motherOccupation),
      motherProfession: optional(body.motherProfession),
      motherIncome: optional(body.motherIncome),
    };
  }

  private admissionExtra(value: unknown): StudentAdmissionExtra {
    const source = typeof value === "string" ? (() => {
      try {
        return JSON.parse(value) as unknown;
      } catch {
        return {};
      }
    })() : value;
    if (!source || typeof source !== "object" || Array.isArray(source)) return {};
    const row = source as Record<string, unknown>;
    const text = (key: string) => (typeof row[key] === "string" ? row[key].trim() : "");
    const parents = Array.isArray(row.parents)
      ? row.parents
          .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
          .map((item) => ({
            name: String(item.name ?? "").trim(),
            occupation: String(item.occupation ?? "").trim(),
            phone: nepalMobile(item.phone, "Parent phone") ?? "",
          }))
          .filter((item) => item.name || item.phone)
      : [];
    const documents = Array.isArray(row.documents)
      ? row.documents
          .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
          .map((item) => ({
            name: String(item.name ?? "").trim() || "document",
            dataUrl: String(item.dataUrl ?? "").trim(),
          }))
          .filter((item) => item.dataUrl.startsWith("data:") && item.dataUrl.length < 2_000_000)
          .slice(0, 8)
      : [];
    const custom = Array.isArray(row.custom)
      ? row.custom
          .filter((item): item is Record<string, unknown> => !!item && typeof item === "object")
          .map((item) => ({
            label: String(item.label ?? "").trim(),
            value: String(item.value ?? "").trim(),
          }))
          .filter((item) => item.label)
          .slice(0, 20)
      : [];
    return {
      bankName: text("bankName") || undefined,
      bankAccount: text("bankAccount") || undefined,
      bankHolder: text("bankHolder") || undefined,
      documentNotes: text("documentNotes") || undefined,
      parents: parents.length ? parents : undefined,
      documents: documents.length ? documents : undefined,
      custom: custom.length ? custom : undefined,
    };
  }

  private async requirePortalStudent(tenantId: string, id: string) {
    const [row] = await this.db
      .select({
        id: students.id,
        name: students.name,
        portalUsername: students.portalUsername,
        portalPasswordHash: students.portalPasswordHash,
        smsPhone: students.smsPhone,
        fatherMobile: students.fatherMobile,
        status: students.status,
        classId: students.classId,
      })
      .from(students)
      .where(and(eq(students.id, id), eq(students.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Student not found");
    return row;
  }

  private async requireEmployee(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.id, id), eq(employees.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new BadRequestException("Add a teacher before creating a class");
  }

  private async requireClass(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: classes.id })
      .from(classes)
      .where(and(eq(classes.id, id), eq(classes.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new BadRequestException("Add a class before admitting a student");
  }

  private familyView(value: unknown): FamilyListView {
    return value === "active" || value === "inactive" ? value : "all";
  }

  private async familySummaries(tenantId: string) {
    const familyRows = await this.db.select().from(families).where(eq(families.tenantId, tenantId)).orderBy(asc(families.name));
    const studentRows = await this.db
      .select({
        id: students.id,
        registrationNo: students.registrationNo,
        name: students.name,
        className: classes.name,
        status: students.status,
        familyId: students.familyId,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(eq(students.tenantId, tenantId));
    const guardianRows = tableReady(familyGuardians)
      ? await this.db.select().from(familyGuardians).where(eq(familyGuardians.tenantId, tenantId))
      : [];
    return familyRows.map((family) => {
      const linked = studentRows.filter((row) => row.familyId === family.id);
      const enrolledActive = linked.filter((row) => row.status === "active").length;
      const manual: FamilyManualStatus = family.status === "inactive" ? "inactive" : "active";
      const guardians = guardianRows
        .filter((row) => row.familyId === family.id)
        .map((row) => ({
          id: row.id,
          name: row.name,
          phone: row.phone,
          relation: row.relation,
          isPrimary: row.isPrimary,
        }));
      const guardianName =
        family.guardianName ||
        guardians.find((row) => row.isPrimary)?.name ||
        family.fatherName ||
        family.motherName ||
        null;
      return {
        id: family.id,
        code: family.code,
        name: family.name,
        phone: family.phone,
        guardianName,
        address: family.address,
        fatherName: family.fatherName,
        fatherPhone: family.fatherPhone,
        motherName: family.motherName,
        motherPhone: family.motherPhone,
        manualStatus: manual,
        effectiveStatus: familyEffectiveStatus(manual, enrolledActive),
        deactivatedAt: family.deactivatedAt,
        deactivateReason: family.deactivateReason,
        linkedCount: linked.length,
        enrolledActiveCount: enrolledActive,
        students: linked,
        guardians,
      };
    });
  }

  private async nextFamilyCode(tenantId: string) {
    const rows = await this.db.select({ code: families.code }).from(families).where(eq(families.tenantId, tenantId));
    let max = 0;
    for (const row of rows) {
      const match = /^FAM-(\d+)$/i.exec(row.code ?? "");
      if (match) max = Math.max(max, Number(match[1]));
    }
    return `FAM-${String(max + 1).padStart(4, "0")}`;
  }

  private async familyValues(tenantId: string, body: Record<string, unknown>) {
    return {
      tenantId,
      code: await this.nextFamilyCode(tenantId),
      name: required(body.name, "Family name"),
      phone: nepalMobile(body.phone ?? body.guardianPhone, "Primary contact"),
      guardianName: optional(body.guardianName),
      address: optional(body.address),
      fatherName: optional(body.fatherName),
      fatherPhone: nepalMobile(body.fatherPhone, "Father phone"),
      motherName: optional(body.motherName),
      motherPhone: nepalMobile(body.motherPhone, "Mother phone"),
      status: "active" as const,
    };
  }

  private familyPatch(body: Record<string, unknown>) {
    const patch: {
      name?: string;
      phone?: string | null;
      guardianName?: string | null;
      address?: string | null;
      fatherName?: string | null;
      fatherPhone?: string | null;
      motherName?: string | null;
      motherPhone?: string | null;
    } = {};
    if (body.name !== undefined) patch.name = required(body.name, "Family name");
    if (body.phone !== undefined || body.guardianPhone !== undefined) patch.phone = nepalMobile(body.phone ?? body.guardianPhone, "Primary contact");
    if (body.guardianName !== undefined) patch.guardianName = optional(body.guardianName);
    if (body.address !== undefined) patch.address = optional(body.address);
    if (body.fatherName !== undefined) patch.fatherName = optional(body.fatherName);
    if (body.fatherPhone !== undefined) patch.fatherPhone = nepalMobile(body.fatherPhone, "Father phone");
    if (body.motherName !== undefined) patch.motherName = optional(body.motherName);
    if (body.motherPhone !== undefined) patch.motherPhone = nepalMobile(body.motherPhone, "Mother phone");
    return patch;
  }

  private guardiansFromBody(
    body: Record<string, unknown>,
    family: { guardianName: string | null; phone: string | null; fatherName: string | null; fatherPhone: string | null; motherName: string | null; motherPhone: string | null },
  ) {
    const rows: Array<{ name: string; phone: string | null; relation: string; isPrimary: boolean }> = [];
    const push = (name: string | null, phone: string | null, relation: string, isPrimary: boolean) => {
      if (!name) return;
      if (rows.some((row) => row.name.toLowerCase() === name.toLowerCase() && row.relation === relation)) return;
      rows.push({ name, phone, relation, isPrimary: rows.length === 0 ? true : isPrimary });
    };
    const guardianName = optional(body.guardianName) ?? family.guardianName;
    const phone = nepalMobile(body.phone ?? body.guardianPhone) ?? family.phone;
    push(guardianName, phone, "guardian", true);
    push(optional(body.fatherName) ?? family.fatherName, nepalMobile(body.fatherPhone) ?? family.fatherPhone, "father", rows.length === 0);
    push(optional(body.motherName) ?? family.motherName, nepalMobile(body.motherPhone) ?? family.motherPhone, "mother", rows.length === 0);
    const extra = Array.isArray(body.guardians) ? body.guardians : [];
    for (const item of extra) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const name = optional(row.name);
      if (!name) continue;
      const relation = optional(row.relation) || "guardian";
      push(name, nepalMobile(row.phone, "Guardian phone"), relation, row.isPrimary === true);
    }
    if (rows.length && !rows.some((row) => row.isPrimary)) rows[0].isPrimary = true;
    return rows;
  }

  private async replaceGuardians(
    tenantId: string,
    familyId: string,
    body: Record<string, unknown>,
    family: { guardianName: string | null; phone: string | null; fatherName: string | null; fatherPhone: string | null; motherName: string | null; motherPhone: string | null },
  ) {
    if (!tableReady(familyGuardians)) return;
    const rows = this.guardiansFromBody(body, family);
    await this.db.delete(familyGuardians).where(and(eq(familyGuardians.tenantId, tenantId), eq(familyGuardians.familyId, familyId)));
    if (!rows.length) return;
    await this.db.insert(familyGuardians).values(rows.map((row) => ({ tenantId, familyId, ...row })));
  }

  private async recordFamilyStatus(tenantId: string, familyId: string, action: string, reason: string | null, actor: AuthUser) {
    if (!tableReady(familyStatusEvents)) return;
    await this.db.insert(familyStatusEvents).values({
      tenantId,
      familyId,
      action,
      reason,
      actorId: actor.id,
      actorName: actor.name,
    });
  }

  private async requireFamilyRow(tenantId: string, id: string) {
    const [row] = await this.db.select().from(families).where(and(eq(families.id, id), eq(families.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Family not found");
    return row;
  }

  private async requireFamily(tenantId: string, id: string) {
    await this.requireFamilyRow(tenantId, id);
  }

  private rethrowUnique(error: unknown, message: string): never {
    const code = (value: unknown) =>
      typeof value === "object" && value && "code" in value ? (value as { code?: string }).code : undefined;
    if (code(error) === "23505" || code((error as { cause?: unknown })?.cause) === "23505") {
      throw new ConflictException(message);
    }
    throw error;
  }
}

function uniqueConstraint(error: unknown) {
  const name = (value: unknown) =>
    typeof value === "object" && value && "constraint" in value ? String((value as { constraint?: string }).constraint ?? "") : "";
  return `${name(error)} ${name((error as { cause?: unknown })?.cause)}`.toLowerCase();
}
