import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  academicSections,
  classes,
  examMarkDistributions,
  examRegisterMarks,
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

function money(value: unknown, label: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new BadRequestException(`${label} must be zero or more`);
  return parsed.toFixed(2);
}

@Injectable()
export class ExamRegisterService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(tenantId: string, typeId?: string, classId?: string, subjectId?: string, sectionId?: string) {
    const filters = [eq(examRegisterMarks.tenantId, tenantId)];
    if (typeId) filters.push(eq(examRegisterMarks.typeId, typeId));
    if (classId) filters.push(eq(examRegisterMarks.classId, classId));
    if (subjectId) filters.push(eq(examRegisterMarks.subjectId, subjectId));
    if (sectionId) filters.push(eq(examRegisterMarks.sectionId, sectionId));
    const rows = await this.db
      .select({
        id: examRegisterMarks.id,
        typeId: examRegisterMarks.typeId,
        examName: examTypes.name,
        classId: examRegisterMarks.classId,
        className: classes.name,
        sectionId: examRegisterMarks.sectionId,
        sectionName: academicSections.name,
        subjectId: examRegisterMarks.subjectId,
        subjectName: subjects.name,
        studentId: examRegisterMarks.studentId,
        studentName: students.name,
        registrationNo: students.registrationNo,
        rollNo: students.rollNo,
        obtained: examRegisterMarks.obtained,
        parts: examRegisterMarks.parts,
      })
      .from(examRegisterMarks)
      .innerJoin(examTypes, eq(examTypes.id, examRegisterMarks.typeId))
      .innerJoin(classes, eq(classes.id, examRegisterMarks.classId))
      .innerJoin(academicSections, eq(academicSections.id, examRegisterMarks.sectionId))
      .innerJoin(subjects, eq(subjects.id, examRegisterMarks.subjectId))
      .innerJoin(students, eq(students.id, examRegisterMarks.studentId))
      .where(and(...filters))
      .orderBy(asc(students.registrationNo));
    return rows.map((row) => ({
      ...row,
      obtained: Number(row.obtained).toFixed(2),
      parts: row.parts ?? {},
    }));
  }

  async draft(tenantId: string, typeId: string, classId: string, subjectId: string, sectionId: string) {
    const exam = required(typeId, "Exam");
    const klass = required(classId, "Class");
    const subject = required(subjectId, "Subject");
    const section = required(sectionId, "Section");
    const setup = await this.requireSetup(tenantId, exam, klass, subject, section);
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
    return {
      examMark: setup.examMark,
      distributions: setup.distributions,
      rows: people.map((row) => {
        const saved = existing.find((item) => item.studentId === row.studentId);
        return {
          id: saved?.id ?? "",
          studentId: row.studentId,
          studentName: row.studentName,
          registrationNo: row.registrationNo,
          rollNo: row.rollNo ?? "",
          obtained: saved?.obtained ?? "",
          parts: saved?.parts ?? {},
        };
      }),
    };
  }

  async save(tenantId: string, body: Record<string, unknown>) {
    const typeId = required(body.typeId ?? body.examId, "Exam");
    const classId = required(body.classId, "Class");
    const subjectId = required(body.subjectId, "Subject");
    const sectionId = required(body.sectionId, "Section");
    const draft = await this.draft(tenantId, typeId, classId, subjectId, sectionId);
    const allowed = new Map(draft.rows.map((row) => [row.studentId, row]));
    const examMark = Number(draft.examMark);
    const rows = Array.isArray(body.rows) ? body.rows : [];
    for (const item of rows) {
      const row = item as Record<string, unknown>;
      const studentId = required(row.studentId, "Student");
      const current = allowed.get(studentId);
      if (!current) continue;
      const parsed = this.parseRow(row, draft.distributions, examMark);
      if (current.id) {
        await this.db.update(examRegisterMarks).set(parsed).where(eq(examRegisterMarks.id, current.id));
      } else {
        await this.db.insert(examRegisterMarks).values({ tenantId, typeId, classId, sectionId, subjectId, studentId, ...parsed });
      }
    }
    return { ok: true, rows: await this.list(tenantId, typeId, classId, subjectId, sectionId) };
  }

  async delete(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: examRegisterMarks.id })
      .from(examRegisterMarks)
      .where(and(eq(examRegisterMarks.id, id), eq(examRegisterMarks.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Marks register entry not found");
    await this.db.delete(examRegisterMarks).where(eq(examRegisterMarks.id, id));
    return { ok: true };
  }

  private parseRow(row: Record<string, unknown>, distributions: Array<{ id: string; title: string; marks: string }>, examMark: number) {
    const parts: Record<string, string> = {};
    if (distributions.length) {
      let total = 0;
      for (const dist of distributions) {
        const raw = (row.parts as Record<string, unknown> | undefined)?.[dist.id] ?? row[dist.id];
        const value = money(raw ?? 0, dist.title);
        if (Number(value) - Number(dist.marks) > 0.009) {
          throw new BadRequestException(`${dist.title} cannot exceed ${Number(dist.marks).toFixed(2)}.`);
        }
        parts[dist.id] = value;
        total += Number(value);
      }
      if (total - examMark > 0.009) throw new BadRequestException("Total marks cannot exceed the exam mark.");
      return { obtained: total.toFixed(2), parts };
    }
    const obtained = money(row.obtained ?? row.marks ?? 0, "Marks");
    if (Number(obtained) - examMark > 0.009) throw new BadRequestException("Marks cannot exceed the exam mark.");
    return { obtained, parts };
  }

  private async requireSetup(tenantId: string, typeId: string, classId: string, subjectId: string, sectionId: string) {
    const [type] = await this.db.select({ id: examTypes.id }).from(examTypes).where(and(eq(examTypes.id, typeId), eq(examTypes.tenantId, tenantId))).limit(1);
    if (!type) throw new NotFoundException("Exam type not found");
    const [setup] = await this.db
      .select({ id: examSetups.id, examMark: examSetups.examMark })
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
    const distributions = await this.db
      .select({
        id: examMarkDistributions.id,
        title: examMarkDistributions.title,
        marks: examMarkDistributions.marks,
      })
      .from(examMarkDistributions)
      .where(and(eq(examMarkDistributions.tenantId, tenantId), eq(examMarkDistributions.setupId, setup.id)))
      .orderBy(asc(examMarkDistributions.sortOrder));
    return {
      examMark: Number(setup.examMark).toFixed(2),
      distributions: distributions.map((row) => ({ ...row, marks: Number(row.marks).toFixed(2) })),
    };
  }
}
