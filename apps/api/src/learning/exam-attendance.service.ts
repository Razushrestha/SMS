import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  academicSections,
  classes,
  examAttendances,
  examSetups,
  examTypes,
  students,
  subjects,
  type Database,
} from "@nepatronix/db";
import { and, asc, eq, isNull, or } from "drizzle-orm";
import { DB } from "../db/db.module";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function statusOf(value: unknown) {
  return value === "absent" ? "absent" : "present";
}

@Injectable()
export class ExamAttendanceService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(tenantId: string, typeId?: string, classId?: string, subjectId?: string, sectionId?: string) {
    const filters = [eq(examAttendances.tenantId, tenantId)];
    if (typeId) filters.push(eq(examAttendances.typeId, typeId));
    if (classId) filters.push(eq(examAttendances.classId, classId));
    if (subjectId) filters.push(eq(examAttendances.subjectId, subjectId));
    if (sectionId) filters.push(eq(examAttendances.sectionId, sectionId));
    return this.db
      .select({
        id: examAttendances.id,
        typeId: examAttendances.typeId,
        examName: examTypes.name,
        classId: examAttendances.classId,
        className: classes.name,
        sectionId: examAttendances.sectionId,
        sectionName: academicSections.name,
        subjectId: examAttendances.subjectId,
        subjectName: subjects.name,
        studentId: examAttendances.studentId,
        studentName: students.name,
        registrationNo: students.registrationNo,
        rollNo: students.rollNo,
        status: examAttendances.status,
      })
      .from(examAttendances)
      .innerJoin(examTypes, eq(examTypes.id, examAttendances.typeId))
      .innerJoin(classes, eq(classes.id, examAttendances.classId))
      .innerJoin(academicSections, eq(academicSections.id, examAttendances.sectionId))
      .innerJoin(subjects, eq(subjects.id, examAttendances.subjectId))
      .innerJoin(students, eq(students.id, examAttendances.studentId))
      .where(and(...filters))
      .orderBy(asc(students.registrationNo));
  }

  async draft(tenantId: string, typeId: string, classId: string, subjectId: string, sectionId: string) {
    const exam = required(typeId, "Exam");
    const klass = required(classId, "Class");
    const subject = required(subjectId, "Subject");
    const section = required(sectionId, "Section");
    await this.requireSetup(tenantId, exam, klass, subject, section);
    const people = await this.db
      .select({
        studentId: students.id,
        studentName: students.name,
        registrationNo: students.registrationNo,
        rollNo: students.rollNo,
      })
      .from(students)
      .where(
        and(
          eq(students.tenantId, tenantId),
          eq(students.classId, klass),
          eq(students.status, "active"),
          or(eq(students.sectionId, section), isNull(students.sectionId)),
        ),
      )
      .orderBy(asc(students.registrationNo));
    const existing = await this.list(tenantId, exam, klass, subject, section);
    return people.map((row) => {
      const saved = existing.find((item) => item.studentId === row.studentId);
      return {
        id: saved?.id ?? "",
        studentId: row.studentId,
        studentName: row.studentName,
        registrationNo: row.registrationNo,
        rollNo: row.rollNo ?? "",
        status: saved?.status ?? "present",
      };
    });
  }

  async save(tenantId: string, body: Record<string, unknown>) {
    const typeId = required(body.typeId ?? body.examId, "Exam");
    const classId = required(body.classId, "Class");
    const subjectId = required(body.subjectId, "Subject");
    const sectionId = required(body.sectionId, "Section");
    const draft = await this.draft(tenantId, typeId, classId, subjectId, sectionId);
    const allowed = new Map(draft.map((row) => [row.studentId, row]));
    const rows = Array.isArray(body.rows) ? body.rows : [];
    for (const item of rows) {
      const row = item as Record<string, unknown>;
      const studentId = required(row.studentId, "Student");
      const current = allowed.get(studentId);
      if (!current) continue;
      const status = statusOf(row.status);
      if (current.id) {
        await this.db.update(examAttendances).set({ status }).where(eq(examAttendances.id, current.id));
      } else {
        await this.db.insert(examAttendances).values({ tenantId, typeId, classId, sectionId, subjectId, studentId, status });
      }
    }
    return { ok: true, rows: await this.list(tenantId, typeId, classId, subjectId, sectionId) };
  }

  async delete(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: examAttendances.id })
      .from(examAttendances)
      .where(and(eq(examAttendances.id, id), eq(examAttendances.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Exam attendance not found");
    await this.db.delete(examAttendances).where(eq(examAttendances.id, id));
    return { ok: true };
  }

  private async requireSetup(tenantId: string, typeId: string, classId: string, subjectId: string, sectionId: string) {
    const [type] = await this.db.select({ id: examTypes.id }).from(examTypes).where(and(eq(examTypes.id, typeId), eq(examTypes.tenantId, tenantId))).limit(1);
    if (!type) throw new NotFoundException("Exam type not found");
    const [setup] = await this.db
      .select({ id: examSetups.id })
      .from(examSetups)
      .where(
        and(
          eq(examSetups.tenantId, tenantId),
          eq(examSetups.typeId, typeId),
          eq(examSetups.classId, classId),
          eq(examSetups.sectionId, sectionId),
          eq(examSetups.subjectId, subjectId),
        ),
      )
      .limit(1);
    if (!setup) throw new BadRequestException("Add exam setup for this exam, class, section, and subject first.");
  }
}
