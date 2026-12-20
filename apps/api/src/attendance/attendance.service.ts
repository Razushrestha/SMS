import { BadRequestException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  academicSections,
  attendanceRecords,
  classes,
  employees,
  students,
  subjectAttendanceRecords,
  subjectCatalog,
  type Database,
} from "@nepatronix/db";
import { and, asc, eq, gte, inArray, lte } from "drizzle-orm";
import { DB } from "../db/db.module";
import { AuditService, type Actor } from "../audit/audit.service";
import type { AuthUser } from "../auth/current-user.decorator";
import { linkedStudentIds } from "../auth/children";

type MarkStatus = "present" | "leave" | "absent" | "late" | "half_day" | "holiday";
const STUDENT_STATUSES = ["present", "late", "absent", "half_day", "holiday"] as const;
const EMPLOYEE_STATUSES = ["present", "leave", "absent"] as const;
const STAFF_ROLES = ["principal", "management_staff", "teacher", "accountant", "store_manager", "other"] as const;

function required(value: unknown, label: string) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new BadRequestException(`${label} is required`);
  }
  return value.trim();
}

function dateKey(value: unknown, label = "Date") {
  const date = required(value, label);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException(`Choose a valid ${label.toLowerCase()}`);
  return date;
}

function monthKey(value: unknown) {
  const month = required(value, "Month");
  if (!/^\d{4}-\d{2}$/.test(month)) throw new BadRequestException("Choose a valid month");
  return month;
}

function dayName(iso: string) {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    weekday: "long",
    timeZone: "UTC",
  });
}

function statusLabel(status: string) {
  if (status === "present") return "Present";
  if (status === "leave") return "On Leave";
  if (status === "absent") return "Absent";
  return "NOT MARKED";
}

function sourceLabel(source: string) {
  return source === "rfid" ? "RFID" : "Manual";
}

function parseMarks(value: unknown, allowed: readonly string[]) {
  if (!Array.isArray(value) || value.length === 0) throw new BadRequestException("The sheet is empty");
  const seen = new Set<string>();
  return value.map((item) => {
    if (!item || typeof item !== "object") throw new BadRequestException("Each row needs a person and a status");
    const row = item as Record<string, unknown>;
    const personId = required(row.personId, "Person");
    const status = required(row.status, "Status");
    if (!allowed.includes(status)) {
      throw new BadRequestException("Choose a valid attendance status");
    }
    if (seen.has(personId)) throw new BadRequestException("Each person can appear once on the sheet");
    seen.add(personId);
    const note = typeof row.note === "string" ? row.note.trim() : "";
    return { personId, status: status as MarkStatus, note };
  });
}

function counts(rows: Array<{ status: string }>) {
  return {
    total: rows.length,
    present: rows.filter((row) => row.status === "present").length,
    leave: rows.filter((row) => row.status === "leave").length,
    absent: rows.filter((row) => row.status === "absent").length,
  };
}

function daysInMonth(month: string) {
  const [year, monthNumber] = month.split("-").map(Number);
  return new Date(Date.UTC(year, monthNumber, 0)).getUTCDate();
}

@Injectable()
export class AttendanceService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly audit: AuditService,
  ) {}

  async own(user: AuthUser) {
    if (user.role !== "student" && user.role !== "parent") throw new ForbiddenException("This role cannot open that page.");
    const ids = await linkedStudentIds(this.db, user);
    const people = await this.db
      .select({
        id: students.id,
        name: students.name,
        className: classes.name,
        fatherName: students.fatherName,
        motherName: students.motherName,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(eq(students.tenantId, user.tenantId))
      .orderBy(asc(students.registrationNo));
    const linked = people.filter((person) => ids.has(person.id));
    const day = this.today();
    const month = day.slice(0, 7);
    if (!linked.length) {
      return {
        today: day,
        month,
        people: [],
        message: user.role === "parent" ? "No students are linked to this parent." : "No student record matches this login.",
      };
    }
    const rows = await this.db
      .select()
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.tenantId, user.tenantId), inArray(attendanceRecords.studentId, linked.map((person) => person.id))));
    return {
      today: day,
      month,
      message: "",
      people: linked.map((person) => {
        const marks = rows.filter((row) => row.studentId === person.id);
        const current = marks.find((row) => row.attendanceDate === day);
        return {
          name: person.name,
          className: person.className,
          today: current
            ? { status: current.status, inTime: current.markedTime, outTime: current.outTime }
            : { status: "not marked", inTime: null, outTime: null },
          month: marks
            .filter((row) => row.attendanceDate.startsWith(month))
            .map((row) => ({ date: row.attendanceDate, status: row.status, inTime: row.markedTime, outTime: row.outTime })),
        };
      }),
    };
  }

  async studentSheet(tenantId: string, classId: string, dateRaw: string, sectionIdRaw?: string) {
    const date = dateKey(dateRaw);
    const classroom = await this.requireClass(tenantId, classId);
    const sectionId = sectionIdRaw?.trim() || "";
    const section = sectionId ? await this.requireSection(tenantId, classroom.id, sectionId) : null;
    const people = await this.activeStudents(tenantId, classroom.id, section?.id);
    const saved = people.length
      ? await this.db
          .select({
            studentId: attendanceRecords.studentId,
            status: attendanceRecords.status,
            note: attendanceRecords.note,
          })
          .from(attendanceRecords)
          .where(
            and(
              eq(attendanceRecords.tenantId, tenantId),
              eq(attendanceRecords.attendanceDate, date),
              inArray(
                attendanceRecords.studentId,
                people.map((person) => person.id),
              ),
            ),
          )
      : [];
    const savedByStudent = new Map(saved.map((row) => [row.studentId, row]));
    const holiday = people.length > 0 && people.every((person) => savedByStudent.get(person.id)?.status === "holiday");
    return {
      date,
      classId: classroom.id,
      className: classroom.name,
      sectionId: section?.id ?? "",
      sectionName: section?.name ?? "",
      holiday,
      rows: people.map((person) => {
        const mark = savedByStudent.get(person.id);
        return {
          personId: person.id,
          registrationNo: person.registrationNo,
          rollNo: person.rollNo ?? "",
          name: person.name,
          status: mark?.status ?? "present",
          note: mark?.note ?? "",
          saved: Boolean(mark),
        };
      }),
    };
  }

  async saveStudentSheet(tenantId: string, actor: Actor, body: Record<string, unknown>) {
    const date = dateKey(body.date);
    const classroom = await this.requireClass(tenantId, required(body.classId, "Class"));
    const sectionId = typeof body.sectionId === "string" ? body.sectionId.trim() : "";
    const people = await this.activeStudents(tenantId, classroom.id, sectionId || undefined);
    const marks = parseMarks(body.marks, STUDENT_STATUSES);
    this.assertWholeSheet(
      people.map((person) => person.id),
      marks.map((mark) => mark.personId),
      "Save the whole class sheet.",
    );
    await this.upsertPeople(tenantId, actor, date, marks, "student");
    return { message: "Attendance saved successfully." };
  }

  async importStudentSheet(tenantId: string, actor: Actor, body: Record<string, unknown>) {
    const date = dateKey(body.date);
    const classroom = await this.requireClass(tenantId, required(body.classId, "Class"));
    const sectionId = typeof body.sectionId === "string" ? body.sectionId.trim() : "";
    const people = await this.activeStudents(tenantId, classroom.id, sectionId || undefined);
    const byReg = new Map(people.map((person) => [person.registrationNo.trim().toLowerCase(), person]));
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (!rows.length) throw new BadRequestException("Upload at least one attendance row.");
    const marks = people.map((person) => ({ personId: person.id, status: "present" as MarkStatus, note: "" }));
    const errors: Array<{ row: number; message: string }> = [];
    for (const [index, item] of rows.entries()) {
      if (!item || typeof item !== "object") {
        errors.push({ row: index + 1, message: "Row is empty." });
        continue;
      }
      const row = item as Record<string, unknown>;
      const registration = String(row.registrationNo ?? row.admissionNo ?? "").trim().toLowerCase();
      const person = byReg.get(registration);
      if (!person) {
        errors.push({ row: index + 1, message: "Admission number was not found in this class." });
        continue;
      }
      const raw = String(row.status ?? "present").trim().toLowerCase().replace(/\s+/g, "_");
      const status =
        raw === "p" || raw === "present" || raw === "1"
          ? "present"
          : raw === "l" || raw === "late" || raw === "2"
            ? "late"
            : raw === "a" || raw === "absent" || raw === "3"
              ? "absent"
              : raw === "h" || raw === "half_day" || raw === "halfday" || raw === "4"
                ? "half_day"
                : raw === "holiday"
                  ? "holiday"
                  : "";
      if (!status) {
        errors.push({ row: index + 1, message: "Status must be Present, Late, Absent, or Half Day." });
        continue;
      }
      const note = String(row.note ?? "").trim();
      const at = marks.findIndex((mark) => mark.personId === person.id);
      if (at >= 0) marks[at] = { personId: person.id, status, note };
    }
    await this.upsertPeople(tenantId, actor, date, marks, "student");
    return { message: `Imported attendance for ${people.length} student${people.length === 1 ? "" : "s"}.`, errors };
  }

  async subjectSheet(tenantId: string, classId: string, dateRaw: string, sectionIdRaw: string | undefined, catalogIdRaw: string | undefined) {
    const date = dateKey(dateRaw);
    const classroom = await this.requireClass(tenantId, classId);
    const sectionId = sectionIdRaw?.trim() || "";
    const section = sectionId ? await this.requireSection(tenantId, classroom.id, sectionId) : null;
    const catalog = await this.requireCatalog(tenantId, catalogIdRaw ?? "");
    const people = await this.activeStudents(tenantId, classroom.id, section?.id);
    const saved = people.length
      ? await this.db
          .select({
            studentId: subjectAttendanceRecords.studentId,
            status: subjectAttendanceRecords.status,
            note: subjectAttendanceRecords.note,
          })
          .from(subjectAttendanceRecords)
          .where(
            and(
              eq(subjectAttendanceRecords.tenantId, tenantId),
              eq(subjectAttendanceRecords.catalogId, catalog.id),
              eq(subjectAttendanceRecords.attendanceDate, date),
              inArray(
                subjectAttendanceRecords.studentId,
                people.map((person) => person.id),
              ),
            ),
          )
      : [];
    const savedByStudent = new Map(saved.map((row) => [row.studentId, row]));
    const holiday = people.length > 0 && people.every((person) => savedByStudent.get(person.id)?.status === "holiday");
    return {
      date,
      classId: classroom.id,
      className: classroom.name,
      sectionId: section?.id ?? "",
      sectionName: section?.name ?? "",
      subjectId: catalog.id,
      subjectName: catalog.name,
      holiday,
      rows: people.map((person) => {
        const mark = savedByStudent.get(person.id);
        return {
          personId: person.id,
          registrationNo: person.registrationNo,
          rollNo: person.rollNo ?? "",
          name: person.name,
          status: mark?.status ?? "present",
          note: mark?.note ?? "",
          saved: Boolean(mark),
        };
      }),
    };
  }

  async saveSubjectSheet(tenantId: string, actor: Actor, body: Record<string, unknown>) {
    const date = dateKey(body.date);
    const classroom = await this.requireClass(tenantId, required(body.classId, "Class"));
    const catalog = await this.requireCatalog(tenantId, required(body.subjectId, "Subject"));
    const sectionId = typeof body.sectionId === "string" ? body.sectionId.trim() : "";
    const people = await this.activeStudents(tenantId, classroom.id, sectionId || undefined);
    const marks = parseMarks(body.marks, STUDENT_STATUSES);
    this.assertWholeSheet(
      people.map((person) => person.id),
      marks.map((mark) => mark.personId),
      "Save the whole class sheet.",
    );
    const existing = people.length
      ? await this.db
          .select({
            id: subjectAttendanceRecords.id,
            studentId: subjectAttendanceRecords.studentId,
            status: subjectAttendanceRecords.status,
            note: subjectAttendanceRecords.note,
          })
          .from(subjectAttendanceRecords)
          .where(
            and(
              eq(subjectAttendanceRecords.tenantId, tenantId),
              eq(subjectAttendanceRecords.catalogId, catalog.id),
              eq(subjectAttendanceRecords.attendanceDate, date),
              inArray(
                subjectAttendanceRecords.studentId,
                people.map((person) => person.id),
              ),
            ),
          )
      : [];
    const existingByStudent = new Map(existing.map((row) => [row.studentId, row]));
    await this.db.transaction(async (tx) => {
      for (const mark of marks) {
        const current = existingByStudent.get(mark.personId);
        if (current) {
          if (current.status === mark.status && current.note === mark.note) continue;
          await tx
            .update(subjectAttendanceRecords)
            .set({ status: mark.status, note: mark.note, updatedAt: new Date() })
            .where(eq(subjectAttendanceRecords.id, current.id));
          continue;
        }
        await tx.insert(subjectAttendanceRecords).values({
          tenantId,
          studentId: mark.personId,
          catalogId: catalog.id,
          attendanceDate: date,
          status: mark.status,
          note: mark.note,
        });
      }
    });
    await this.audit.record(tenantId, actor, "attendance_edited", `${catalog.name} attendance saved for ${classroom.name} on ${date}.`);
    return { message: "Attendance saved successfully." };
  }

  private async requireCatalog(tenantId: string, catalogId: string) {
    const id = required(catalogId, "Subject");
    const [row] = await this.db
      .select({ id: subjectCatalog.id, name: subjectCatalog.name })
      .from(subjectCatalog)
      .where(and(eq(subjectCatalog.id, id), eq(subjectCatalog.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new BadRequestException("Choose a valid subject.");
    return row;
  }

  async employeeSheet(tenantId: string, dateRaw: string, staffRoleRaw?: string) {
    const date = dateKey(dateRaw);
    const staffRole = this.requireStaffRole(staffRoleRaw);
    const people = await this.activeEmployees(tenantId, staffRole);
    const saved = people.length
      ? await this.db
          .select({ employeeId: attendanceRecords.employeeId, status: attendanceRecords.status, note: attendanceRecords.note })
          .from(attendanceRecords)
          .where(
            and(
              eq(attendanceRecords.tenantId, tenantId),
              eq(attendanceRecords.attendanceDate, date),
              inArray(
                attendanceRecords.employeeId,
                people.map((person) => person.id),
              ),
            ),
          )
      : [];
    const savedByEmployee = new Map(saved.map((row) => [row.employeeId, row]));
    return {
      date,
      staffRole,
      rows: people.map((person) => {
        const mark = savedByEmployee.get(person.id);
        return {
          personId: person.id,
          staffCode: person.staffCode,
          name: person.name,
          staffRole: person.staffRole,
          status: mark?.status ?? "present",
          note: mark?.note ?? "",
          saved: Boolean(mark),
        };
      }),
    };
  }

  async saveEmployeeSheet(tenantId: string, actor: Actor, body: Record<string, unknown>) {
    const date = dateKey(body.date);
    const staffRole = this.requireStaffRole(body.staffRole);
    const marks = parseMarks(body.marks, EMPLOYEE_STATUSES);
    const people = await this.activeEmployees(tenantId, staffRole);
    this.assertWholeSheet(
      people.map((person) => person.id),
      marks.map((mark) => mark.personId),
      "Save the whole employee sheet.",
    );
    await this.upsertPeople(tenantId, actor, date, marks, "employee");
    return { message: "Attendance saved successfully." };
  }

  async importEmployeeSheet(tenantId: string, actor: Actor, body: Record<string, unknown>) {
    const date = dateKey(body.date);
    const staffRole = this.requireStaffRole(body.staffRole);
    const people = await this.activeEmployees(tenantId, staffRole);
    const byCode = new Map(people.map((person) => [person.staffCode.trim().toLowerCase(), person]));
    const rows = Array.isArray(body.rows) ? body.rows : [];
    if (!rows.length) throw new BadRequestException("Upload at least one attendance row.");
    const marks = people.map((person) => ({ personId: person.id, status: "present" as MarkStatus, note: "" }));
    const errors: Array<{ row: number; message: string }> = [];
    for (const [index, item] of rows.entries()) {
      if (!item || typeof item !== "object") {
        errors.push({ row: index + 1, message: "Row is empty." });
        continue;
      }
      const row = item as Record<string, unknown>;
      const code = String(row.staffCode ?? row.staffNo ?? "").trim().toLowerCase();
      const person = byCode.get(code);
      if (!person) {
        errors.push({ row: index + 1, message: "Staff no was not found for this role." });
        continue;
      }
      const raw = String(row.status ?? "present").trim().toLowerCase().replace(/\s+/g, "_");
      const status =
        raw === "p" || raw === "present" || raw === "1"
          ? "present"
          : raw === "l" || raw === "leave" || raw === "on_leave" || raw === "2"
            ? "leave"
            : raw === "a" || raw === "absent" || raw === "3"
              ? "absent"
              : "";
      if (!status) {
        errors.push({ row: index + 1, message: "Status must be Present, Leave, or Absent." });
        continue;
      }
      const note = String(row.note ?? "").trim();
      const at = marks.findIndex((mark) => mark.personId === person.id);
      if (at >= 0) marks[at] = { personId: person.id, status, note };
    }
    if (!people.length) throw new BadRequestException("There are no active employees in this role.");
    await this.upsertPeople(tenantId, actor, date, marks, "employee");
    return { message: `Imported attendance for ${people.length} staff.`, errors };
  }

  async studentReport(tenantId: string, fromRaw?: string, toRaw?: string, classId?: string) {
    const { from, to } = this.range(fromRaw, toRaw);
    const filters = [
      eq(attendanceRecords.tenantId, tenantId),
      gte(attendanceRecords.attendanceDate, from),
      lte(attendanceRecords.attendanceDate, to),
    ];
    if (classId) filters.push(eq(students.classId, classId));
    const rows = await this.db
      .select({
        date: attendanceRecords.attendanceDate,
        registrationNo: students.registrationNo,
        name: students.name,
        className: classes.name,
        status: attendanceRecords.status,
        source: attendanceRecords.source,
        markedTime: attendanceRecords.markedTime,
      })
      .from(attendanceRecords)
      .innerJoin(students, eq(students.id, attendanceRecords.studentId))
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(...filters))
      .orderBy(asc(attendanceRecords.attendanceDate), asc(students.registrationNo));
    return {
      from,
      to,
      counts: counts(rows),
      rows: rows.map((row) => ({
        date: row.date,
        day: dayName(row.date),
        studentId: row.registrationNo,
        name: row.name,
        className: row.className,
        status: statusLabel(row.status),
        type: sourceLabel(row.source),
        time: row.markedTime,
      })),
    };
  }

  async employeeReport(tenantId: string, fromRaw?: string, toRaw?: string) {
    const { from, to } = this.range(fromRaw, toRaw);
    const rows = await this.db
      .select({
        date: attendanceRecords.attendanceDate,
        employeeId: employees.id,
        name: employees.name,
        status: attendanceRecords.status,
        source: attendanceRecords.source,
        markedTime: attendanceRecords.markedTime,
      })
      .from(attendanceRecords)
      .innerJoin(employees, eq(employees.id, attendanceRecords.employeeId))
      .where(
        and(
          eq(attendanceRecords.tenantId, tenantId),
          gte(attendanceRecords.attendanceDate, from),
          lte(attendanceRecords.attendanceDate, to),
        ),
      )
      .orderBy(asc(attendanceRecords.attendanceDate), asc(employees.name));
    return {
      from,
      to,
      counts: counts(rows),
      rows: rows.map((row) => ({
        date: row.date,
        day: dayName(row.date),
        employeeId: row.employeeId,
        name: row.name,
        type: sourceLabel(row.source),
        status: statusLabel(row.status),
        time: row.markedTime,
      })),
    };
  }

  async classReport(tenantId: string, dateRaw: string) {
    const date = dateKey(dateRaw);
    const rooms = await this.db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(eq(classes.tenantId, tenantId))
      .orderBy(asc(classes.name));
    const people = await this.db
      .select({ id: students.id, classId: students.classId })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), eq(students.status, "active")));
    const marks = people.length
      ? await this.db
          .select({ studentId: attendanceRecords.studentId, status: attendanceRecords.status })
          .from(attendanceRecords)
          .where(
            and(
              eq(attendanceRecords.tenantId, tenantId),
              eq(attendanceRecords.attendanceDate, date),
              inArray(
                attendanceRecords.studentId,
                people.map((person) => person.id),
              ),
            ),
          )
      : [];
    const statusByStudent = new Map(marks.map((mark) => [mark.studentId, mark.status]));
    return {
      date,
      classes: rooms.map((room) => {
        const members = people.filter((person) => person.classId === room.id);
        const marked = members.filter((person) => statusByStudent.has(person.id));
        const present = members.filter((person) => statusByStudent.get(person.id) === "present").length;
        const leave = members.filter((person) => statusByStudent.get(person.id) === "leave").length;
        const absent = members.filter((person) => statusByStudent.get(person.id) === "absent").length;
        const markedAll = members.length > 0 && marked.length === members.length;
        return {
          id: room.id,
          name: room.name,
          total: members.length,
          present: markedAll ? present : null,
          leave: markedAll ? leave : null,
          absent: markedAll ? absent : null,
          presentPercent: markedAll ? Math.round((present / members.length) * 1000) / 10 : null,
        };
      }),
    };
  }

  async monthlyStudents(tenantId: string, classId: string, monthRaw: string) {
    const month = monthKey(monthRaw);
    const classroom = await this.requireClass(tenantId, classId);
    const people = await this.activeStudents(tenantId, classroom.id);
    const rows = await this.marksForMonth(
      tenantId,
      month,
      people.map((person) => person.id),
      "student",
    );
    return this.monthGrid(month, classroom.name, people.map((person) => ({ id: person.id, label: person.name, code: person.registrationNo })), rows, "student");
  }

  async monthlyEmployees(tenantId: string, monthRaw: string) {
    const month = monthKey(monthRaw);
    const people = await this.activeEmployees(tenantId);
    const rows = await this.marksForMonth(
      tenantId,
      month,
      people.map((person) => person.id),
      "employee",
    );
    return this.monthGrid(month, null, people.map((person) => ({ id: person.id, label: person.name, code: person.staffRole })), rows, "employee");
  }

  private monthGrid(
    month: string,
    className: string | null,
    people: Array<{ id: string; label: string; code: string }>,
    rows: Array<{ personId: string | null; attendanceDate: string; status: string }>,
    kind: "student" | "employee",
  ) {
    const dayCount = daysInMonth(month);
    const days = Array.from({ length: dayCount }, (_, index) => String(index + 1).padStart(2, "0"));
    const byPerson = new Map<string, Map<string, string>>();
    for (const row of rows) {
      if (!row.personId) continue;
      const day = row.attendanceDate.slice(-2);
      const own = byPerson.get(row.personId) ?? new Map<string, string>();
      own.set(
        day,
        row.status === "present"
          ? "P"
          : row.status === "leave"
            ? "L"
            : row.status === "late"
              ? "T"
              : row.status === "half_day"
                ? "H"
                : row.status === "holiday"
                  ? "Hol"
                  : "A",
      );
      byPerson.set(row.personId, own);
    }
    return {
      month,
      className,
      days,
      rows: people.map((person) => {
        const own = byPerson.get(person.id) ?? new Map<string, string>();
        const cells = days.map((day) => own.get(day) ?? "");
        return {
          id: person.id,
          label: person.label,
          code: person.code,
          kind,
          cells,
          present: cells.filter((cell) => cell === "P").length,
          leave: cells.filter((cell) => cell === "L").length,
          absent: cells.filter((cell) => cell === "A").length,
        };
      }),
    };
  }

  private async marksForMonth(tenantId: string, month: string, personIds: string[], kind: "student" | "employee") {
    if (personIds.length === 0) return [];
    const from = `${month}-01`;
    const to = `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
    const personColumn = kind === "student" ? attendanceRecords.studentId : attendanceRecords.employeeId;
    const rows = await this.db
      .select({
        personId: personColumn,
        attendanceDate: attendanceRecords.attendanceDate,
        status: attendanceRecords.status,
      })
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.tenantId, tenantId),
          gte(attendanceRecords.attendanceDate, from),
          lte(attendanceRecords.attendanceDate, to),
          inArray(personColumn, personIds),
        ),
      );
    return rows;
  }

  private async upsertPeople(
    tenantId: string,
    actor: Actor,
    date: string,
    marks: Array<{ personId: string; status: MarkStatus; note?: string }>,
    kind: "student" | "employee",
  ) {
    const personColumn = kind === "student" ? attendanceRecords.studentId : attendanceRecords.employeeId;
    const existing = await this.db
      .select({
        id: attendanceRecords.id,
        personId: personColumn,
        status: attendanceRecords.status,
        note: attendanceRecords.note,
      })
      .from(attendanceRecords)
      .where(
        and(
          eq(attendanceRecords.tenantId, tenantId),
          eq(attendanceRecords.attendanceDate, date),
          inArray(
            personColumn,
            marks.map((mark) => mark.personId),
          ),
        ),
      );
    const existingByPerson = new Map(existing.map((row) => [row.personId, row]));
    const changes: Array<{ personId: string; from: string; to: string }> = [];
    await this.db.transaction(async (tx) => {
      for (const mark of marks) {
        const current = existingByPerson.get(mark.personId);
        if (current) {
          if (current.status === mark.status && current.note === (mark.note ?? "")) continue;
          if (current.status !== mark.status) changes.push({ personId: mark.personId, from: current.status, to: mark.status });
          await tx
            .update(attendanceRecords)
            .set({
              status: mark.status,
              note: mark.note ?? "",
              editedManually: true,
              editedByName: actor.name,
              updatedAt: new Date(),
            })
            .where(eq(attendanceRecords.id, current.id));
          continue;
        }
        await tx.insert(attendanceRecords).values({
          tenantId,
          studentId: kind === "student" ? mark.personId : null,
          employeeId: kind === "employee" ? mark.personId : null,
          attendanceDate: date,
          status: mark.status,
          note: mark.note ?? "",
          source: "manual",
          markedTime: "-",
        });
      }
    });
    if (!changes.length) return;
    const ids = changes.map((change) => change.personId);
    const named = kind === "student"
      ? await this.db.select({ id: students.id, name: students.name }).from(students).where(inArray(students.id, ids))
      : await this.db.select({ id: employees.id, name: employees.name }).from(employees).where(inArray(employees.id, ids));
    const names = new Map(named.map((row) => [row.id, row.name]));
    for (const change of changes) {
      await this.audit.record(tenantId, actor, "attendance_edited", `${names.get(change.personId) ?? "Someone"} on ${date} changed from ${change.from} to ${change.to}.`);
    }
  }

  private assertWholeSheet(expected: string[], received: string[], message: string) {
    if (expected.length === 0) throw new BadRequestException(message === "Save the whole class sheet." ? "This class has no active students." : "There are no active employees.");
    const incoming = new Set(received);
    if (expected.length !== received.length || expected.some((id) => !incoming.has(id))) {
      throw new BadRequestException(message);
    }
  }

  private today() {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  }

  private range(fromRaw?: string, toRaw?: string) {
    const today = new Date();
    const fallbackTo = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    const fallbackFrom = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-01`;
    const from = fromRaw ? dateKey(fromRaw, "From") : fallbackFrom;
    const to = toRaw ? dateKey(toRaw, "To") : fallbackTo;
    if (from > to) throw new BadRequestException("The start date is after the end date");
    return { from, to };
  }

  private async requireClass(tenantId: string, classId: string) {
    const [classroom] = await this.db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.tenantId, tenantId)))
      .limit(1);
    if (!classroom) throw new NotFoundException("Class not found.");
    return classroom;
  }

  private async requireSection(tenantId: string, _classId: string, sectionId: string) {
    const [row] = await this.db
      .select({ id: academicSections.id, name: academicSections.name })
      .from(academicSections)
      .where(and(eq(academicSections.id, sectionId), eq(academicSections.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new BadRequestException("Section is required");
    return row;
  }

  private activeStudents(tenantId: string, classId: string, sectionId?: string) {
    return this.db
      .select({
        id: students.id,
        name: students.name,
        registrationNo: students.registrationNo,
        rollNo: students.rollNo,
      })
      .from(students)
      .where(
        and(
          eq(students.tenantId, tenantId),
          eq(students.classId, classId),
          eq(students.status, "active"),
          ...(sectionId ? [eq(students.sectionId, sectionId)] : []),
        ),
      )
      .orderBy(asc(students.registrationNo));
  }

  private requireStaffRole(value: unknown) {
    const role = required(value, "Role");
    if (!STAFF_ROLES.includes(role as (typeof STAFF_ROLES)[number])) {
      throw new BadRequestException("Choose a valid role");
    }
    return role as (typeof STAFF_ROLES)[number];
  }

  private activeEmployees(tenantId: string, staffRole?: (typeof STAFF_ROLES)[number]) {
    return this.db
      .select({ id: employees.id, staffCode: employees.staffCode, name: employees.name, staffRole: employees.staffRole })
      .from(employees)
      .where(
        and(
          eq(employees.tenantId, tenantId),
          eq(employees.status, "active"),
          ...(staffRole ? [eq(employees.staffRole, staffRole)] : []),
        ),
      )
      .orderBy(asc(employees.name));
  }
}
