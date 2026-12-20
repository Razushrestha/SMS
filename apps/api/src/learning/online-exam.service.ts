import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  academicSections,
  classSectionAssignments,
  classes,
  examQuestionBank,
  examQuestionGroups,
  onlineExams,
  subjects,
  type Database,
} from "@nepatronix/db";
import { and, eq } from "drizzle-orm";
import { DB } from "../db/db.module";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function optional(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function wholeNumber(value: unknown, label: string, min: number) {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < min) throw new BadRequestException(`${label} must be at least ${min}`);
  return parsed;
}

function unique(error: unknown) {
  const code = (error as { code?: string; cause?: { code?: string } }).code ?? (error as { cause?: { code?: string } }).cause?.code;
  return code === "23505";
}

const QUESTION_TYPES = ["Multiple Choice", "True False", "Fill in the blanks", "Short Answer", "Descriptive"];

function questionTypeOf(value: unknown) {
  const type = required(value, "Question type");
  if (!QUESTION_TYPES.includes(type)) throw new BadRequestException("Question type is invalid");
  return type;
}

function asDate(value: unknown, label: string) {
  const text = required(value, label).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new BadRequestException(`${label} must be a valid date`);
  return text;
}

function asTime(value: unknown, label: string) {
  const text = required(value, label);
  const match = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?(?:\s*([AaPp][Mm]))?$/);
  if (!match) throw new BadRequestException(`${label} must be a valid time`);
  let hours = Number(match[1]);
  const minutes = match[2];
  const meridiem = match[3]?.toLowerCase();
  if (meridiem) {
    if (hours === 12) hours = meridiem === "am" ? 0 : 12;
    else if (meridiem === "pm") hours += 12;
  }
  if (hours > 23) throw new BadRequestException(`${label} must be a valid time`);
  return `${String(hours).padStart(2, "0")}:${minutes}`;
}

function percentValue(value: unknown, label: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) throw new BadRequestException(`${label} must be between 0 and 100`);
  return parsed.toFixed(2);
}

function durationMinutes(examDate: string, startTime: string, endDate: string, endTime: string) {
  const start = new Date(`${examDate}T${startTime}:00`);
  const end = new Date(`${endDate}T${endTime}:00`);
  const minutes = Math.round((end.getTime() - start.getTime()) / 60000);
  if (!Number.isFinite(minutes) || minutes < 1) throw new BadRequestException("End date and time must be after the start");
  return minutes;
}

function examStatus(examDate: string | null, startTime: string | null, endDate: string | null, endTime: string | null) {
  if (!examDate || !startTime || !endDate || !endTime) return "Upcoming";
  const now = Date.now();
  const start = new Date(`${examDate}T${startTime}:00`).getTime();
  const end = new Date(`${endDate}T${endTime}:00`).getTime();
  if (now < start) return "Upcoming";
  if (now > end) return "Closed";
  return "Ongoing";
}

@Injectable()
export class OnlineExamService {
  constructor(@Inject(DB) private readonly db: Database) {}

  listGroups(tenantId: string) {
    return this.db
      .select({ id: examQuestionGroups.id, name: examQuestionGroups.name, description: examQuestionGroups.description })
      .from(examQuestionGroups)
      .where(eq(examQuestionGroups.tenantId, tenantId))
      .orderBy(examQuestionGroups.name);
  }

  async saveGroup(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = { name: required(body.name ?? body.title, "Title"), description: optional(body.description) };
    try {
      if (id) {
        await this.requireGroup(tenantId, id);
        await this.db.update(examQuestionGroups).set(values).where(eq(examQuestionGroups.id, id));
        return (await this.listGroups(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(examQuestionGroups).values({ tenantId, ...values }).returning({ id: examQuestionGroups.id });
      return (await this.listGroups(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That question group already exists.");
      throw error;
    }
  }

  async deleteGroup(tenantId: string, id: string) {
    await this.requireGroup(tenantId, id);
    const [used] = await this.db
      .select({ id: examQuestionBank.id })
      .from(examQuestionBank)
      .where(and(eq(examQuestionBank.tenantId, tenantId), eq(examQuestionBank.groupId, id)))
      .limit(1);
    if (used) throw new ConflictException("This group is used in the question bank.");
    await this.db.delete(examQuestionGroups).where(and(eq(examQuestionGroups.id, id), eq(examQuestionGroups.tenantId, tenantId)));
    return { ok: true };
  }

  async listBank(tenantId: string) {
    return this.db
      .select({
        id: examQuestionBank.id,
        question: examQuestionBank.question,
        marks: examQuestionBank.marks,
        questionType: examQuestionBank.questionType,
        groupId: examQuestionBank.groupId,
        groupName: examQuestionGroups.name,
        classId: examQuestionBank.classId,
        className: classes.name,
        sectionId: examQuestionBank.sectionId,
        sectionName: academicSections.name,
      })
      .from(examQuestionBank)
      .innerJoin(examQuestionGroups, eq(examQuestionGroups.id, examQuestionBank.groupId))
      .leftJoin(classes, eq(classes.id, examQuestionBank.classId))
      .leftJoin(academicSections, eq(academicSections.id, examQuestionBank.sectionId))
      .where(eq(examQuestionBank.tenantId, tenantId))
      .orderBy(examQuestionGroups.name, examQuestionBank.createdAt);
  }

  async saveBank(tenantId: string, body: Record<string, unknown>, id?: string) {
    const groupId = required(body.groupId, "Group");
    const classId = required(body.classId, "Class");
    const sectionId = required(body.sectionId, "Section");
    await this.requireGroup(tenantId, groupId);
    await this.requireClass(tenantId, classId);
    await this.requireClassSection(tenantId, classId, sectionId);
    const values = {
      groupId,
      classId,
      sectionId,
      questionType: questionTypeOf(body.questionType),
      question: required(body.question, "Question"),
      marks: wholeNumber(body.marks, "Marks", 1),
    };
    if (id) {
      await this.requireQuestion(tenantId, id);
      await this.db.update(examQuestionBank).set(values).where(eq(examQuestionBank.id, id));
      return (await this.listBank(tenantId)).find((row) => row.id === id);
    }
    const [row] = await this.db.insert(examQuestionBank).values({ tenantId, ...values }).returning({ id: examQuestionBank.id });
    return (await this.listBank(tenantId)).find((item) => item.id === row.id);
  }

  async deleteBank(tenantId: string, id: string) {
    await this.requireQuestion(tenantId, id);
    await this.db.delete(examQuestionBank).where(and(eq(examQuestionBank.id, id), eq(examQuestionBank.tenantId, tenantId)));
    return { ok: true };
  }

  async listOnlineExams(tenantId: string) {
    const rows = await this.db
      .select({
        id: onlineExams.id,
        name: onlineExams.name,
        classId: onlineExams.classId,
        className: classes.name,
        sectionId: onlineExams.sectionId,
        sectionName: academicSections.name,
        subjectId: onlineExams.subjectId,
        subjectName: subjects.name,
        examDate: onlineExams.examDate,
        endDate: onlineExams.endDate,
        startTime: onlineExams.startTime,
        endTime: onlineExams.endTime,
        durationMinutes: onlineExams.durationMinutes,
        minimumPercentage: onlineExams.minimumPercentage,
        instruction: onlineExams.instruction,
        autoMarkRegister: onlineExams.autoMarkRegister,
      })
      .from(onlineExams)
      .innerJoin(classes, eq(classes.id, onlineExams.classId))
      .innerJoin(academicSections, eq(academicSections.id, onlineExams.sectionId))
      .innerJoin(subjects, eq(subjects.id, onlineExams.subjectId))
      .where(eq(onlineExams.tenantId, tenantId))
      .orderBy(onlineExams.name);
    return rows.map((row) => {
      const examDate = row.examDate ? String(row.examDate).slice(0, 10) : "";
      const endDate = row.endDate ? String(row.endDate).slice(0, 10) : "";
      const startTime = row.startTime ?? "";
      const endTime = row.endTime ?? "";
      return {
        ...row,
        examDate,
        endDate,
        startTime,
        endTime,
        status: examStatus(examDate || null, startTime || null, endDate || null, endTime || null),
      };
    });
  }

  async saveOnlineExam(tenantId: string, body: Record<string, unknown>, id?: string) {
    const classId = required(body.classId, "Class");
    const sectionId = required(body.sectionId, "Section");
    const subjectId = required(body.subjectId, "Subject");
    await this.requireClass(tenantId, classId);
    await this.requireClassSection(tenantId, classId, sectionId);
    await this.requireSubject(tenantId, subjectId, classId);
    const examDate = asDate(body.examDate ?? body.date, "Date");
    const endDate = asDate(body.endDate, "End date");
    const startTime = asTime(body.startTime, "Start time");
    const endTime = asTime(body.endTime, "End time");
    const values = {
      name: required(body.name ?? body.title, "Exam title"),
      classId,
      sectionId,
      subjectId,
      examDate,
      endDate,
      startTime,
      endTime,
      durationMinutes: durationMinutes(examDate, startTime, endDate, endTime),
      minimumPercentage: percentValue(body.minimumPercentage, "Minimum percentage"),
      instruction: required(body.instruction, "Instruction"),
      autoMarkRegister: body.autoMarkRegister === true || body.autoMarkRegister === "true",
    };
    try {
      if (id) {
        await this.requireOnlineExam(tenantId, id);
        await this.db.update(onlineExams).set(values).where(eq(onlineExams.id, id));
        return (await this.listOnlineExams(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(onlineExams).values({ tenantId, ...values }).returning({ id: onlineExams.id });
      return (await this.listOnlineExams(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That online exam already exists.");
      throw error;
    }
  }

  async deleteOnlineExam(tenantId: string, id: string) {
    await this.requireOnlineExam(tenantId, id);
    await this.db.delete(onlineExams).where(and(eq(onlineExams.id, id), eq(onlineExams.tenantId, tenantId)));
    return { ok: true };
  }

  private async requireGroup(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: examQuestionGroups.id })
      .from(examQuestionGroups)
      .where(and(eq(examQuestionGroups.id, id), eq(examQuestionGroups.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Question group not found");
  }

  private async requireClass(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: classes.id })
      .from(classes)
      .where(and(eq(classes.id, id), eq(classes.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Class not found");
  }

  private async requireClassSection(tenantId: string, classId: string, sectionId: string) {
    const [section] = await this.db
      .select({ id: academicSections.id })
      .from(academicSections)
      .where(and(eq(academicSections.id, sectionId), eq(academicSections.tenantId, tenantId)))
      .limit(1);
    if (!section) throw new NotFoundException("Section not found");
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
    if (!link) throw new BadRequestException("That section is not assigned to this class.");
  }

  private async requireSubject(tenantId: string, id: string, classId: string) {
    const [row] = await this.db
      .select({ id: subjects.id })
      .from(subjects)
      .where(and(eq(subjects.id, id), eq(subjects.tenantId, tenantId), eq(subjects.classId, classId)))
      .limit(1);
    if (!row) throw new NotFoundException("Subject not found");
  }

  private async requireQuestion(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: examQuestionBank.id })
      .from(examQuestionBank)
      .where(and(eq(examQuestionBank.id, id), eq(examQuestionBank.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Question not found");
  }

  private async requireOnlineExam(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: onlineExams.id })
      .from(onlineExams)
      .where(and(eq(onlineExams.id, id), eq(onlineExams.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Online exam not found");
  }
}
