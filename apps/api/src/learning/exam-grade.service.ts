import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { examGrades, type Database } from "@nepatronix/db";
import { and, desc, eq } from "drizzle-orm";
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

@Injectable()
export class ExamGradeService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async list(tenantId: string) {
    const rows = await this.db
      .select({
        id: examGrades.id,
        name: examGrades.name,
        gpa: examGrades.gpa,
        percentFrom: examGrades.percentFrom,
        percentTo: examGrades.percentTo,
        gpaFrom: examGrades.gpaFrom,
        gpaTo: examGrades.gpaTo,
        description: examGrades.description,
      })
      .from(examGrades)
      .where(eq(examGrades.tenantId, tenantId))
      .orderBy(desc(examGrades.percentFrom), desc(examGrades.gpa));
    return rows.map((row) => ({
      ...row,
      gpa: Number(row.gpa).toFixed(2),
      percentFrom: Number(row.percentFrom).toFixed(2),
      percentTo: Number(row.percentTo).toFixed(2),
      gpaFrom: Number(row.gpaFrom).toFixed(2),
      gpaTo: Number(row.gpaTo).toFixed(2),
      description: row.description ?? "",
    }));
  }

  async save(tenantId: string, body: Record<string, unknown>, id?: string) {
    const name = required(body.name ?? body.gradeName, "Grade name");
    const gpa = money(body.gpa, "GPA");
    const percentFrom = money(body.percentFrom, "Percent from");
    const percentTo = money(body.percentTo, "Percent to");
    const gpaFrom = money(body.gpaFrom, "GPA from");
    const gpaTo = money(body.gpaTo, "GPA to");
    if (Number(percentFrom) - Number(percentTo) > 0.009) throw new BadRequestException("Percent from cannot be greater than percent to.");
    if (Number(gpaFrom) - Number(gpaTo) > 0.009) throw new BadRequestException("GPA from cannot be greater than GPA to.");
    if (Number(percentTo) > 100.009) throw new BadRequestException("Percent to cannot exceed 100.");
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const values = { name, gpa, percentFrom, percentTo, gpaFrom, gpaTo, description: description || null };
    try {
      if (id) {
        await this.require(tenantId, id);
        await this.db.update(examGrades).set(values).where(eq(examGrades.id, id));
      } else {
        await this.db.insert(examGrades).values({ tenantId, ...values });
      }
      return this.list(tenantId);
    } catch (error) {
      if (error instanceof NotFoundException || error instanceof BadRequestException) throw error;
      if (unique(error)) throw new ConflictException("That grade already exists.");
      throw error;
    }
  }

  async delete(tenantId: string, id: string) {
    await this.require(tenantId, id);
    await this.db.delete(examGrades).where(and(eq(examGrades.id, id), eq(examGrades.tenantId, tenantId)));
    return { ok: true };
  }

  private async require(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: examGrades.id }).from(examGrades).where(and(eq(examGrades.id, id), eq(examGrades.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Grade not found");
  }
}
