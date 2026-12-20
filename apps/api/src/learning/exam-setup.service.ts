import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  academicSections,
  classes,
  examMarkDistributions,
  examSetups,
  examTypes,
  subjects,
  type Database,
} from "@nepatronix/db";
import { and, asc, eq, sql } from "drizzle-orm";
import { DB } from "../db/db.module";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function unique(error: unknown) {
  const code = (error as { code?: string; cause?: { code?: string } }).code ?? (error as { cause?: { code?: string } }).cause?.code;
  return code === "23505";
}

function money(value: unknown, label: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new BadRequestException(`${label} must be zero or more`);
  return parsed.toFixed(2);
}

function asBool(value: unknown) {
  if (value === false || value === "false" || value === 0 || value === "0" || value === "no") return false;
  return true;
}

type DistInput = { title: string; marks: string };

@Injectable()
export class ExamSetupService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async listTypes(tenantId: string) {
    const rows = await this.db
      .select({
        id: examTypes.id,
        name: examTypes.name,
        averagePassing: examTypes.averagePassing,
        averageMark: sql<string>`coalesce(avg(${examSetups.examMark}::numeric), 0)`,
      })
      .from(examTypes)
      .leftJoin(examSetups, and(eq(examSetups.typeId, examTypes.id), eq(examSetups.tenantId, tenantId)))
      .where(eq(examTypes.tenantId, tenantId))
      .groupBy(examTypes.id, examTypes.name, examTypes.averagePassing)
      .orderBy(asc(examTypes.name));
    return rows.map((row) => ({
      ...row,
      averageMark: Number(row.averageMark).toFixed(2),
    }));
  }

  async saveType(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = { name: required(body.name, "Exam name"), averagePassing: asBool(body.averagePassing) };
    try {
      if (id) {
        await this.requireType(tenantId, id);
        await this.db.update(examTypes).set(values).where(eq(examTypes.id, id));
        return (await this.listTypes(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(examTypes).values({ tenantId, ...values }).returning({ id: examTypes.id });
      return (await this.listTypes(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That exam type already exists.");
      throw error;
    }
  }

  async deleteType(tenantId: string, id: string) {
    await this.requireType(tenantId, id);
    const [used] = await this.db.select({ id: examSetups.id }).from(examSetups).where(and(eq(examSetups.tenantId, tenantId), eq(examSetups.typeId, id))).limit(1);
    if (used) throw new ConflictException("This exam type is used in exam setup.");
    await this.db.delete(examTypes).where(and(eq(examTypes.id, id), eq(examTypes.tenantId, tenantId)));
    return { ok: true };
  }

  async listSetups(tenantId: string) {
    const rows = await this.db
      .select({
        id: examSetups.id,
        typeId: examSetups.typeId,
        examTitle: examTypes.name,
        classId: examSetups.classId,
        className: classes.name,
        sectionId: examSetups.sectionId,
        sectionName: academicSections.name,
        subjectId: examSetups.subjectId,
        subjectName: subjects.name,
        examMark: examSetups.examMark,
      })
      .from(examSetups)
      .innerJoin(examTypes, eq(examTypes.id, examSetups.typeId))
      .innerJoin(classes, eq(classes.id, examSetups.classId))
      .innerJoin(academicSections, eq(academicSections.id, examSetups.sectionId))
      .innerJoin(subjects, eq(subjects.id, examSetups.subjectId))
      .where(eq(examSetups.tenantId, tenantId))
      .orderBy(asc(examTypes.name), asc(classes.name), asc(subjects.name));
    const dists = await this.db
      .select({
        id: examMarkDistributions.id,
        setupId: examMarkDistributions.setupId,
        title: examMarkDistributions.title,
        marks: examMarkDistributions.marks,
      })
      .from(examMarkDistributions)
      .where(eq(examMarkDistributions.tenantId, tenantId))
      .orderBy(asc(examMarkDistributions.sortOrder));
    return rows.map((row) => ({
      ...row,
      examMark: Number(row.examMark).toFixed(2),
      distributions: dists
        .filter((item) => item.setupId === row.id)
        .map((item) => ({ id: item.id, title: item.title, marks: Number(item.marks).toFixed(2) })),
    }));
  }

  async saveSetup(tenantId: string, body: Record<string, unknown>, id?: string) {
    const typeId = required(body.typeId ?? body.examSystem, "Exam system");
    const classId = required(body.classId, "Class");
    const sectionId = required(body.sectionId, "Section");
    const subjectId = required(body.subjectId, "Subject");
    await this.requireType(tenantId, typeId);
    const examMark = money(body.examMark, "Exam mark");
    const distributions = this.parseDistributions(body.distributions, Number(examMark));
    const values = { typeId, classId, sectionId, subjectId, examMark };
    try {
      const setupId = id
        ? (await this.requireSetup(tenantId, id), id)
        : (await this.db.insert(examSetups).values({ tenantId, ...values }).returning({ id: examSetups.id }))[0].id;
      if (id) await this.db.update(examSetups).set(values).where(eq(examSetups.id, id));
      await this.db.delete(examMarkDistributions).where(eq(examMarkDistributions.setupId, setupId));
      if (distributions.length) {
        await this.db.insert(examMarkDistributions).values(
          distributions.map((item, index) => ({
            tenantId,
            setupId,
            title: item.title,
            marks: item.marks,
            sortOrder: index,
          })),
        );
      }
      return (await this.listSetups(tenantId)).find((row) => row.id === setupId);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      if (unique(error)) throw new ConflictException("That exam setup already exists for this class, section, and subject.");
      throw error;
    }
  }

  async deleteSetup(tenantId: string, id: string) {
    await this.requireSetup(tenantId, id);
    await this.db.delete(examSetups).where(and(eq(examSetups.id, id), eq(examSetups.tenantId, tenantId)));
    return { ok: true };
  }

  private parseDistributions(value: unknown, examMark: number): DistInput[] {
    if (!Array.isArray(value)) return [];
    const rows = value
      .map((item) => {
        const row = item as Record<string, unknown>;
        const title = typeof row.title === "string" ? row.title.trim() : "";
        if (!title) return null;
        return { title, marks: money(row.marks, "Exam mark") };
      })
      .filter((item): item is DistInput => Boolean(item));
    const total = rows.reduce((sum, row) => sum + Number(row.marks), 0);
    if (rows.length && Math.abs(total - examMark) > 0.009) {
      throw new BadRequestException("Mark distribution total must match the exam mark.");
    }
    return rows;
  }

  private async requireType(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: examTypes.id }).from(examTypes).where(and(eq(examTypes.id, id), eq(examTypes.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Exam type not found");
  }

  private async requireSetup(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: examSetups.id }).from(examSetups).where(and(eq(examSetups.id, id), eq(examSetups.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Exam setup not found");
  }
}
