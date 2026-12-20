import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  academicSections,
  classes,
  examSchedules,
  examSetups,
  examTypes,
  subjects,
  type Database,
} from "@nepatronix/db";
import { and, asc, eq } from "drizzle-orm";
import { DB } from "../db/db.module";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function optional(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function timeValue(value: unknown, label: string) {
  const text = optional(value);
  if (!text) return null;
  if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(text)) throw new BadRequestException(`${label} must be a valid time`);
  return text.slice(0, 5);
}

function asDate(value: unknown) {
  if (!value) return "";
  if (typeof value === "string") return value.slice(0, 10);
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

@Injectable()
export class ExamScheduleService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(tenantId: string, typeId?: string, classId?: string, sectionId?: string) {
    const filters = [eq(examSchedules.tenantId, tenantId)];
    if (typeId) filters.push(eq(examSchedules.typeId, typeId));
    if (classId) filters.push(eq(examSchedules.classId, classId));
    if (sectionId) filters.push(eq(examSchedules.sectionId, sectionId));
    const rows = await this.db
      .select({
        id: examSchedules.id,
        typeId: examSchedules.typeId,
        examName: examTypes.name,
        classId: examSchedules.classId,
        className: classes.name,
        sectionId: examSchedules.sectionId,
        sectionName: academicSections.name,
        subjectId: examSchedules.subjectId,
        subjectName: subjects.name,
        examDate: examSchedules.examDate,
        startsAt: examSchedules.startsAt,
        endsAt: examSchedules.endsAt,
        room: examSchedules.room,
      })
      .from(examSchedules)
      .innerJoin(examTypes, eq(examTypes.id, examSchedules.typeId))
      .innerJoin(classes, eq(classes.id, examSchedules.classId))
      .innerJoin(academicSections, eq(academicSections.id, examSchedules.sectionId))
      .innerJoin(subjects, eq(subjects.id, examSchedules.subjectId))
      .where(and(...filters))
      .orderBy(asc(examSchedules.examDate), asc(examSchedules.startsAt), asc(subjects.name));
    return rows.map((row) => ({
      ...row,
      examDate: asDate(row.examDate),
      startsAt: row.startsAt ?? "",
      endsAt: row.endsAt ?? "",
      room: row.room ?? "",
    }));
  }

  async draft(tenantId: string, typeId: string, classId: string, sectionId: string) {
    const exam = required(typeId, "Exam");
    const klass = required(classId, "Class");
    const section = required(sectionId, "Section");
    await this.requireType(tenantId, exam);
    const setups = await this.db
      .select({
        setupId: examSetups.id,
        subjectId: examSetups.subjectId,
        subjectName: subjects.name,
      })
      .from(examSetups)
      .innerJoin(subjects, eq(subjects.id, examSetups.subjectId))
      .where(
        and(
          eq(examSetups.tenantId, tenantId),
          eq(examSetups.typeId, exam),
          eq(examSetups.classId, klass),
          eq(examSetups.sectionId, section),
        ),
      )
      .orderBy(asc(subjects.name));
    if (!setups.length) throw new BadRequestException("Add exam setup for this exam, class, and section first.");
    const existing = await this.list(tenantId, exam, klass, section);
    return setups.map((row) => {
      const saved = existing.find((item) => item.subjectId === row.subjectId);
      return {
        id: saved?.id ?? "",
        subjectId: row.subjectId,
        subjectName: row.subjectName,
        examDate: saved?.examDate ?? "",
        startsAt: saved?.startsAt ?? "",
        endsAt: saved?.endsAt ?? "",
        room: saved?.room ?? "",
      };
    });
  }

  async save(tenantId: string, body: Record<string, unknown>) {
    const typeId = required(body.typeId ?? body.examId, "Exam");
    const classId = required(body.classId, "Class");
    const sectionId = required(body.sectionId, "Section");
    await this.requireType(tenantId, typeId);
    const rows = Array.isArray(body.rows) ? body.rows : [];
    const draft = await this.draft(tenantId, typeId, classId, sectionId);
    const allowed = new Set(draft.map((row) => row.subjectId));
    const saved: string[] = [];
    for (const item of rows) {
      const row = item as Record<string, unknown>;
      const subjectId = required(row.subjectId, "Subject");
      if (!allowed.has(subjectId)) continue;
      const examDate = optional(row.examDate);
      const startsAt = timeValue(row.startsAt, "Start time");
      const endsAt = timeValue(row.endsAt, "End time");
      const room = optional(row.room) || null;
      if (!examDate && !startsAt && !endsAt && !room) {
        await this.db
          .delete(examSchedules)
          .where(
            and(
              eq(examSchedules.tenantId, tenantId),
              eq(examSchedules.typeId, typeId),
              eq(examSchedules.classId, classId),
              eq(examSchedules.sectionId, sectionId),
              eq(examSchedules.subjectId, subjectId),
            ),
          );
        continue;
      }
      if (!examDate) throw new BadRequestException("Exam date is required for scheduled subjects.");
      if (startsAt && endsAt && startsAt >= endsAt) throw new BadRequestException("End time must be after start time.");
      const values = { examDate, startsAt, endsAt, room };
      const current = draft.find((item) => item.subjectId === subjectId);
      if (current?.id) {
        await this.db.update(examSchedules).set(values).where(eq(examSchedules.id, current.id));
        saved.push(current.id);
      } else {
        const [created] = await this.db
          .insert(examSchedules)
          .values({ tenantId, typeId, classId, sectionId, subjectId, ...values })
          .returning({ id: examSchedules.id });
        saved.push(created.id);
      }
    }
    return { ok: true, count: saved.length, rows: await this.list(tenantId, typeId, classId, sectionId) };
  }

  async delete(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: examSchedules.id })
      .from(examSchedules)
      .where(and(eq(examSchedules.id, id), eq(examSchedules.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Exam schedule not found");
    await this.db.delete(examSchedules).where(eq(examSchedules.id, id));
    return { ok: true };
  }

  private async requireType(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: examTypes.id }).from(examTypes).where(and(eq(examTypes.id, id), eq(examTypes.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Exam type not found");
  }
}
