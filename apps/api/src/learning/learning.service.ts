import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { certificateTitle, conductGrade, duesNote } from "../common/certificate-fields";
import {
  admissionLetters,
  attendanceRecords,
  behaviourRatings,
  certificateTemplates,
  certificates,
  classes,
  classLessons,
  classSectionAssignments,
  classTopics,
  lessonPlans,
  lessonPlanTopics,
  classTestMarks,
  classTests,
  employees,
  examMarks,
  institutes,
  lmsCourseCategories,
  lmsCourseLevels,
  lmsVimeoSettings,
  lmsSettings,
  lmsCourseSubcategories,
  lmsCourses,
  lmsCourseEnrolls,
  lmsPurchaseLogs,
  lmsFeeInvoices,
  schoolPreferences,
  exams,
  examSubjects,
  resultCardRuns,
  gradingSettings,
  families,
  homework,
  jobLetters,
  academicSections,
  studyMaterials,
  students,
  subjects,
  type Database,
} from "@nepatronix/db";
import { randomBytes } from "crypto";
import { and, asc, count, desc, eq, gte, inArray, isNull, lte, notInArray, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import QRCode from "qrcode";
import type { AuthUser } from "../auth/current-user.decorator";
import { linkedStudentIds } from "../auth/children";
import { hashPassword } from "../auth/session";
import { affectiveTraits, psychomotorTraits } from "../campus/traits";
import { DB } from "../db/db.module";
import { defaultBands, gradeFor, round1, round2, type GradeBand } from "./learning.grade";
import { commissionShares, defaultLmsSettings, parseFlag, parseHosts } from "./lms-settings";

type Settings = {
  weakBelow: number;
  strongFrom: number;
  overallFailAt: number;
  subjectFailAt: number;
  failSubjectCount: number;
  bands: GradeBand[];
};

const allowedMime = new Set(["image/jpeg", "image/png", "image/gif", "image/webp", "application/pdf"]);

const defaultAdmissionRules = `The school rules have been established in partnership with the community over a long period of time. They reflect the school community's expectations in terms of acceptable standards of behaviour, dress and personal presentation in the widest sense.
Students are expected to follow the school rules at all times when on the school grounds, representing the school, attending a school activity or when clearly associated with the school i.e. when wearing school uniform.
Students have the responsibility:
To attend school regularly
To respect the right of others to learn
To respect their peers and teachers regardless of ethnicity, religion or gender
To respect the property and equipment of the school and others
To carry out reasonable instructions to the best of their ability
To conduct themselves in a courteous and appropriate manner in school and in public
To keep the school environment and the local community free from litter
To observe the uniform code of the school
To read all school notices and bring them to their parents'/guardians' attention`;

const defaultEmployeeRules = `The school rules have been established in partnership with the community over a long period of time. They reflect the school community's expectations in terms of acceptable standards of behaviour, dress and personal presentation in the widest sense.
Staff are expected to follow the school rules at all times when on the school grounds, representing the school, attending a school activity or when clearly associated with the school.
Staff have the responsibility:
To attend school regularly
To respect the right of others to learn
To respect their peers and students regardless of ethnicity, religion or gender
To respect the property and equipment of the school and others
To carry out reasonable instructions to the best of their ability
To conduct themselves in a courteous and appropriate manner in school and in public
To keep the school environment and the local community free from litter
To observe the professional code of the school
To read all school notices and act on them promptly`;

const defaultCertificateTemplate = {
  name: "Leave",
  conduct: "Excellent",
  duesNote: "All dues are cleared.",
  body: "This is to certify that {name}, child of {father}, admission number {admissionNumber}, class {className}, born {dateOfBirth}, admitted {admissionDate}, is granted leave on {date} for {reason}. Conduct is {conduct}. {dues}",
};

function required(value: unknown, label: string) {
  if (typeof value !== "string" || value.trim().length === 0) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function optionalText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function dateKey(value: unknown, label = "Date") {
  const date = required(value, label);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new BadRequestException(`Choose a valid ${label.toLowerCase()}`);
  return date;
}

function numberValue(value: unknown, label: string) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0) throw new BadRequestException(`${label} must be zero or more`);
  return number;
}

function homeworkMarks(value: unknown) {
  if (value === "" || value === null || value === undefined) throw new BadRequestException("Marks are required");
  const marks = Math.round(Number(value));
  if (!Number.isFinite(marks) || marks < 0) throw new BadRequestException("Marks must be zero or more");
  return marks;
}

function evaluationDateFrom(body: Record<string, unknown>, homeworkDate: string) {
  if (body.evaluationDate === null || body.evaluationDate === "") return null;
  if (body.evaluationDate === undefined) return undefined;
  const evaluationDate = dateKey(body.evaluationDate, "Evaluation date");
  if (evaluationDate < homeworkDate) throw new BadRequestException("Evaluation date cannot be before the homework date.");
  return evaluationDate;
}

function attachmentFrom(body: Record<string, unknown>) {
  const name = optionalText(body.attachmentName);
  const data = optionalText(body.attachmentData);
  if (!data) return { attachmentName: null, attachmentData: null };
  const match = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(data);
  if (!match || !allowedMime.has(match[1])) {
    throw new BadRequestException("Attachment must be a JPG, PNG, GIF, WEBP, or PDF");
  }
  const bytes = Math.floor((match[2].length * 3) / 4);
  if (bytes > 500 * 1024) throw new BadRequestException("Attachment must be 500 KB or smaller");
  return { attachmentName: name ?? "attachment", attachmentData: data };
}

@Injectable()
export class LearningService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async settings(tenantId: string) {
    const [existing] = await this.db.select().from(gradingSettings).where(eq(gradingSettings.tenantId, tenantId)).limit(1);
    const row = existing ?? (await this.db.insert(gradingSettings).values({ tenantId }).returning())[0];
    return this.presentSettings(row);
  }

  async updateSettings(tenantId: string, body: Record<string, unknown>) {
    const current = await this.settings(tenantId);
    const weakBelow = numberValue(body.weakBelow, "Weak cutoff");
    const strongFrom = numberValue(body.strongFrom, "Strong cutoff");
    if (weakBelow > strongFrom) throw new BadRequestException("The weak cutoff cannot be above the strong cutoff");
    const bands = body.bands === undefined ? current.bands : this.parseBands(body.bands);
    const [row] = await this.db
      .update(gradingSettings)
      .set({
        weakBelow: String(weakBelow),
        strongFrom: String(strongFrom),
        overallFailAt: String(numberValue(body.overallFailAt, "Overall fail cutoff")),
        subjectFailAt: String(numberValue(body.subjectFailAt, "Subject fail cutoff")),
        failSubjectCount: Math.max(1, Math.round(numberValue(body.failSubjectCount, "Fail subject count"))),
        bands,
      })
      .where(eq(gradingSettings.tenantId, tenantId))
      .returning();
    return this.presentSettings(row);
  }

  async resetSettings(tenantId: string) {
    await this.settings(tenantId);
    const [row] = await this.db
      .update(gradingSettings)
      .set({ weakBelow: "60", strongFrom: "80", overallFailAt: "32", subjectFailAt: "32", failSubjectCount: 1, bands: defaultBands })
      .where(eq(gradingSettings.tenantId, tenantId))
      .returning();
    return this.presentSettings(row);
  }

  private presentSettings(row: typeof gradingSettings.$inferSelect): Settings {
    return {
      weakBelow: Number(row.weakBelow),
      strongFrom: Number(row.strongFrom),
      overallFailAt: Number(row.overallFailAt),
      subjectFailAt: Number(row.subjectFailAt),
      failSubjectCount: row.failSubjectCount,
      bands: row.bands?.length ? row.bands : defaultBands,
    };
  }

  private parseBands(value: unknown): GradeBand[] {
    if (!Array.isArray(value) || value.length === 0) throw new BadRequestException("Add at least one grade");
    const bands = value.map((item) => {
      const row = item as Record<string, unknown>;
      const grade = required(row.grade, "Grade");
      const lower = numberValue(row.lower, `${grade} lower mark`);
      const upper = numberValue(row.upper, `${grade} upper mark`);
      if (lower > 100 || upper > 100 || lower > upper) throw new BadRequestException(`${grade} needs a lower mark at or below the upper mark, from 0 to 100`);
      return { grade, lower, upper, pass: row.pass === true || row.pass === "true" || row.pass === "PASS" };
    });
    const ordered = [...bands].sort((a, b) => a.lower - b.lower);
    for (let index = 1; index < ordered.length; index += 1) {
      if (ordered[index].lower <= ordered[index - 1].upper) throw new BadRequestException("Grade ranges cannot overlap");
    }
    return bands;
  }

  async listHomework(
    user: AuthUser,
    date?: string,
    classId?: string,
    teacherId?: string,
    sectionId?: string,
    subjectId?: string,
  ) {
    const tenantId = user.tenantId;
    const filters = [eq(homework.tenantId, tenantId)];
    const portal = await this.homeworkPortalScope(user, classId, sectionId);
    if (portal) {
      filters.push(eq(homework.classId, portal.classId));
      if (portal.sectionId) filters.push(eq(homework.sectionId, portal.sectionId));
    } else {
      if (classId) filters.push(eq(homework.classId, classId));
      if (sectionId) filters.push(eq(homework.sectionId, sectionId));
    }
    if (date) filters.push(eq(homework.homeworkDate, dateKey(date)));
    if (subjectId) filters.push(eq(homework.subjectId, subjectId));
    if (teacherId === "admin") filters.push(sql`${homework.setByEmployeeId} is null`);
    else if (teacherId) filters.push(eq(homework.setByEmployeeId, teacherId));
    const rows = await this.db
      .select({
        id: homework.id,
        homeworkDate: homework.homeworkDate,
        submissionDate: homework.submissionDate,
        evaluationDate: homework.evaluationDate,
        marks: homework.marks,
        classId: homework.classId,
        className: classes.name,
        sectionId: homework.sectionId,
        sectionName: academicSections.name,
        subjectId: homework.subjectId,
        subjectName: subjects.name,
        setByEmployeeId: homework.setByEmployeeId,
        teacherName: employees.name,
        detail: homework.detail,
        attachmentName: homework.attachmentName,
      })
      .from(homework)
      .innerJoin(classes, eq(classes.id, homework.classId))
      .innerJoin(subjects, eq(subjects.id, homework.subjectId))
      .leftJoin(academicSections, eq(academicSections.id, homework.sectionId))
      .leftJoin(employees, eq(employees.id, homework.setByEmployeeId))
      .where(and(...filters))
      .orderBy(desc(homework.homeworkDate));
    return rows.map((row) => ({
      ...row,
      teacherName: row.teacherName ?? "admin",
      sectionName: row.sectionName ?? "",
      evaluationDate: row.evaluationDate ?? null,
    }));
  }

  async createHomework(tenantId: string, body: Record<string, unknown>) {
    const classId = required(body.classId, "Class");
    const subjectId = required(body.subjectId, "Subject");
    const sectionId = required(body.sectionId, "Section");
    await this.requireClass(tenantId, classId);
    await this.requireSubject(tenantId, subjectId, classId);
    await this.requireClassSection(tenantId, classId, sectionId);
    const setBy = optionalText(body.setByEmployeeId);
    if (setBy) await this.requireEmployee(tenantId, setBy);
    const file = attachmentFrom(body);
    const homeworkDate = dateKey(body.date, "Homework date");
    const submissionDate = dateKey(body.submissionDate ?? body.date, "Submission date");
    if (submissionDate < homeworkDate) throw new BadRequestException("Submission date cannot be before the homework date.");
    const [row] = await this.db
      .insert(homework)
      .values({
        tenantId,
        homeworkDate,
        submissionDate,
        evaluationDate: evaluationDateFrom(body, homeworkDate) ?? null,
        marks: homeworkMarks(body.marks),
        classId,
        sectionId,
        subjectId,
        setByEmployeeId: setBy,
        detail: required(body.detail, "Description"),
        ...file,
      })
      .returning({ id: homework.id });
    return row;
  }

  async updateHomework(tenantId: string, id: string, body: Record<string, unknown>) {
    const current = await this.requireHomework(tenantId, id);
    const classId = required(body.classId, "Class");
    const subjectId = required(body.subjectId, "Subject");
    const sectionId = required(body.sectionId, "Section");
    await this.requireClass(tenantId, classId);
    await this.requireSubject(tenantId, subjectId, classId);
    await this.requireClassSection(tenantId, classId, sectionId);
    const setBy = optionalText(body.setByEmployeeId);
    if (setBy) await this.requireEmployee(tenantId, setBy);
    const file =
      body.attachmentData === undefined && body.attachmentName === undefined
        ? { attachmentName: current.attachmentName, attachmentData: current.attachmentData }
        : attachmentFrom(body);
    const homeworkDate = dateKey(body.date, "Homework date");
    const submissionDate = dateKey(body.submissionDate ?? body.date, "Submission date");
    if (submissionDate < homeworkDate) throw new BadRequestException("Submission date cannot be before the homework date.");
    const evaluationDate = evaluationDateFrom(body, homeworkDate);
    await this.db
      .update(homework)
      .set({
        homeworkDate,
        submissionDate,
        ...(evaluationDate !== undefined ? { evaluationDate } : {}),
        marks: homeworkMarks(body.marks),
        classId,
        sectionId,
        subjectId,
        setByEmployeeId: setBy,
        detail: required(body.detail, "Description"),
        ...file,
        updatedAt: new Date(),
      })
      .where(eq(homework.id, id));
    return { ok: true };
  }

  async evaluateHomework(user: AuthUser, id: string, body: Record<string, unknown>) {
    const current = await this.requireHomework(user.tenantId, id);
    const evaluationDate =
      body.evaluationDate === null || body.evaluationDate === ""
        ? null
        : dateKey(body.evaluationDate ?? new Date().toISOString().slice(0, 10), "Evaluation date");
    if (evaluationDate && evaluationDate < current.homeworkDate) {
      throw new BadRequestException("Evaluation date cannot be before the homework date.");
    }
    await this.db.update(homework).set({ evaluationDate, updatedAt: new Date() }).where(eq(homework.id, id));
    return { ok: true };
  }

  async homeworkFile(user: AuthUser, id: string) {
    const row = await this.requireHomework(user.tenantId, id);
    await this.assertHomeworkVisible(user, row);
    if (!row.attachmentData) throw new NotFoundException("This homework has no attachment");
    return { name: row.attachmentName, data: row.attachmentData };
  }

  async deleteHomework(tenantId: string, id: string) {
    await this.requireHomework(tenantId, id);
    await this.db.delete(homework).where(eq(homework.id, id));
    return { ok: true };
  }

  private async homeworkPortalScope(user: AuthUser, classId?: string, sectionId?: string) {
    if (user.role !== "student" && user.role !== "parent") return null;
    const ids = [...(await linkedStudentIds(this.db, user))];
    if (!ids.length) throw new ForbiddenException("No student profile is linked to this login.");
    const people = await this.db
      .select({ classId: students.classId, sectionId: students.sectionId })
      .from(students)
      .where(and(eq(students.tenantId, user.tenantId), inArray(students.id, ids)));
    const match = classId
      ? people.find((person) => person.classId === classId && (!sectionId || !person.sectionId || person.sectionId === sectionId))
      : people[0];
    if (!match) throw new ForbiddenException("That class is not linked to this login.");
    return match;
  }

  private async assertHomeworkVisible(user: AuthUser, row: { classId: string; sectionId: string | null }) {
    const portal = await this.homeworkPortalScope(user, row.classId, row.sectionId ?? undefined);
    if (!portal) return;
    if (row.classId !== portal.classId) throw new ForbiddenException("That homework is not for this student.");
    if (portal.sectionId && row.sectionId && row.sectionId !== portal.sectionId) {
      throw new ForbiddenException("That homework is not for this student.");
    }
  }

  private materialKind(value: unknown) {
    const kind = required(value, "Content type");
    if (kind !== "content" && kind !== "syllabus" && kind !== "download" && kind !== "assignments") {
      throw new BadRequestException("Choose a content type");
    }
    return kind;
  }

  private materialAudience(value: unknown) {
    const raw = optionalText(value) ?? "admin";
    if (raw !== "admin" && raw !== "student" && raw !== "all_classes") {
      throw new BadRequestException("Choose who this is available for");
    }
    return raw;
  }

  private materialFileFrom(body: Record<string, unknown>, requiredFile = false) {
    const name = optionalText(body.fileName);
    const data = optionalText(body.fileData);
    if (!data) {
      if (requiredFile) throw new BadRequestException("A file is required");
      return { fileName: null as string | null, fileData: null as string | null };
    }
    const match = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(data);
    const mime = match?.[1] ?? "";
    const allowed =
      /^(image\/jpeg|image\/png|application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|video\/mp4|audio\/mpeg|audio\/mp3|text\/plain|application\/octet-stream)$/.test(
        mime,
      ) || /\.(jpe?g|png|pdf|docx?|mp4|mp3|txt)$/i.test(name ?? "");
    if (!match || !allowed) throw new BadRequestException("jpg, png, jpeg, pdf, doc, docx, mp4, mp3, txt are allowed for upload");
    if (data.length > 600_000) throw new BadRequestException("File is too large.");
    return { fileName: name ?? "file", fileData: data };
  }

  async listMaterials(tenantId: string, kind?: string, classId?: string, sectionId?: string) {
    const filters = [eq(studyMaterials.tenantId, tenantId)];
    if (kind) filters.push(eq(studyMaterials.kind, this.materialKind(kind)));
    if (classId) filters.push(eq(studyMaterials.classId, classId));
    if (sectionId) filters.push(eq(studyMaterials.sectionId, sectionId));
    return this.db
      .select({
        id: studyMaterials.id,
        kind: studyMaterials.kind,
        title: studyMaterials.title,
        description: studyMaterials.description,
        classId: studyMaterials.classId,
        className: classes.name,
        sectionId: studyMaterials.sectionId,
        sectionName: academicSections.name,
        sourceUrl: studyMaterials.sourceUrl,
        fileName: studyMaterials.fileName,
        availableFor: studyMaterials.availableFor,
        postedDate: studyMaterials.postedDate,
        createdAt: studyMaterials.createdAt,
      })
      .from(studyMaterials)
      .leftJoin(classes, eq(classes.id, studyMaterials.classId))
      .leftJoin(academicSections, eq(academicSections.id, studyMaterials.sectionId))
      .where(and(...filters))
      .orderBy(desc(studyMaterials.createdAt));
  }

  async saveMaterial(tenantId: string, body: Record<string, unknown>, id?: string) {
    const kind = this.materialKind(body.kind);
    const title = required(body.title, "Content title");
    const availableFor = this.materialAudience(body.availableFor);
    const postedDate = dateKey(
      optionalText(body.postedDate) || optionalText(body.date) || new Date().toISOString().slice(0, 10),
      "Date",
    );
    const classId = availableFor === "all_classes" ? null : optionalText(body.classId);
    const sectionId = availableFor === "all_classes" ? null : optionalText(body.sectionId);
    if (availableFor === "student" && !classId) throw new BadRequestException("Class is required");
    if (classId) await this.requireClass(tenantId, classId);
    if (sectionId) await this.requireSection(tenantId, sectionId);
    const sourceUrl = optionalText(body.sourceUrl);
    const current = id ? await this.requireMaterial(tenantId, id) : null;
    const keepFile = Boolean(current) && body.fileData === undefined && body.fileName === undefined;
    const file = keepFile
      ? { fileName: current?.fileName ?? null, fileData: current?.fileData ?? null }
      : this.materialFileFrom(body, !sourceUrl);
    if (!file.fileData && !sourceUrl) {
      throw new BadRequestException("Upload a file or add a source URL");
    }
    const values = {
      kind,
      title,
      description: optionalText(body.description),
      classId,
      sectionId,
      subjectId: current?.subjectId ?? null,
      sourceUrl,
      availableFor,
      postedDate,
      ...file,
      updatedAt: new Date(),
    };
    if (current) {
      const [row] = await this.db
        .update(studyMaterials)
        .set(values)
        .where(and(eq(studyMaterials.id, current.id), eq(studyMaterials.tenantId, tenantId)))
        .returning({ id: studyMaterials.id });
      return row;
    }
    const [row] = await this.db.insert(studyMaterials).values({ tenantId, ...values }).returning({ id: studyMaterials.id });
    return row;
  }

  async materialFile(tenantId: string, id: string) {
    const row = await this.requireMaterial(tenantId, id);
    if (!row.fileData) throw new NotFoundException("This item has no file");
    return { name: row.fileName, data: row.fileData };
  }

  async deleteMaterial(tenantId: string, id: string) {
    await this.requireMaterial(tenantId, id);
    await this.db.delete(studyMaterials).where(and(eq(studyMaterials.id, id), eq(studyMaterials.tenantId, tenantId)));
    return { ok: true };
  }

  async listLessons(tenantId: string, classId?: string, subjectId?: string) {
    const filters = [eq(classLessons.tenantId, tenantId)];
    if (classId) filters.push(eq(classLessons.classId, classId));
    if (subjectId) {
      const [picked] = await this.db
        .select({ id: subjects.id, name: subjects.name, classId: subjects.classId })
        .from(subjects)
        .where(and(eq(subjects.id, subjectId), eq(subjects.tenantId, tenantId)))
        .limit(1);
      const aliases = picked
        ? await this.db
            .select({ id: subjects.id })
            .from(subjects)
            .where(and(eq(subjects.tenantId, tenantId), eq(subjects.classId, picked.classId), eq(subjects.name, picked.name)))
        : [];
      const ids = [...new Set([subjectId, ...aliases.map((row) => row.id)])];
      filters.push(inArray(classLessons.subjectId, ids));
    }
    return this.db
      .select({
        id: classLessons.id,
        name: classLessons.name,
        classId: classLessons.classId,
        className: classes.name,
        sectionId: classLessons.sectionId,
        sectionName: academicSections.name,
        subjectId: classLessons.subjectId,
        subjectName: subjects.name,
        createdAt: classLessons.createdAt,
      })
      .from(classLessons)
      .innerJoin(classes, eq(classes.id, classLessons.classId))
      .leftJoin(subjects, eq(subjects.id, classLessons.subjectId))
      .leftJoin(academicSections, eq(academicSections.id, classLessons.sectionId))
      .where(and(...filters))
      .orderBy(asc(classes.name), asc(subjects.name), asc(classLessons.name));
  }

  async saveLessons(tenantId: string, body: Record<string, unknown>, id?: string) {
    const classId = required(body.classId, "Class");
    const subjectId = required(body.subjectId, "Subject");
    await this.requireClass(tenantId, classId);
    await this.requireSubject(tenantId, subjectId, classId);
    const names = this.lessonNames(body);
    if (id) {
      const current = await this.requireLesson(tenantId, id);
      const name = names[0];
      if (!name) throw new BadRequestException("Lesson name is required");
      try {
        const [row] = await this.db
          .update(classLessons)
          .set({ classId, subjectId, name, updatedAt: new Date() })
          .where(and(eq(classLessons.id, current.id), eq(classLessons.tenantId, tenantId)))
          .returning({ id: classLessons.id });
        return row;
      } catch (error) {
        this.throwLessonConflict(error);
      }
    }
    if (!names.length) throw new BadRequestException("Lesson name is required");
    const existing = await this.db
      .select({ name: classLessons.name })
      .from(classLessons)
      .where(and(eq(classLessons.tenantId, tenantId), eq(classLessons.classId, classId), eq(classLessons.subjectId, subjectId)));
    const have = new Set(existing.map((row) => row.name.toLowerCase()));
    const fresh = names.filter((name) => !have.has(name.toLowerCase()));
    if (!fresh.length) throw new ConflictException("That lesson already exists for this class and subject.");
    try {
      const rows = await this.db
        .insert(classLessons)
        .values(fresh.map((name) => ({ tenantId, classId, subjectId, name, updatedAt: new Date() })))
        .returning({ id: classLessons.id, name: classLessons.name });
      return { saved: rows.length };
    } catch (error) {
      this.throwLessonConflict(error);
    }
  }

  async deleteLesson(tenantId: string, id: string) {
    await this.requireLesson(tenantId, id);
    await this.db.delete(classLessons).where(and(eq(classLessons.id, id), eq(classLessons.tenantId, tenantId)));
    return { ok: true };
  }

  async listTopics(tenantId: string, classId?: string, sectionId?: string, subjectId?: string, lessonId?: string) {
    const filters = [eq(classTopics.tenantId, tenantId)];
    if (classId) filters.push(eq(classTopics.classId, classId));
    if (sectionId) filters.push(eq(classTopics.sectionId, sectionId));
    if (subjectId) filters.push(eq(classTopics.subjectId, subjectId));
    if (lessonId) filters.push(eq(classTopics.lessonId, lessonId));
    return this.db
      .select({
        id: classTopics.id,
        name: classTopics.name,
        classId: classTopics.classId,
        className: classes.name,
        sectionId: classTopics.sectionId,
        sectionName: academicSections.name,
        subjectId: classTopics.subjectId,
        subjectName: subjects.name,
        lessonId: classTopics.lessonId,
        lessonName: classLessons.name,
        status: classTopics.status,
        completedDate: classTopics.completedDate,
        teacherId: classTopics.teacherId,
        teacherName: employees.name,
        createdAt: classTopics.createdAt,
      })
      .from(classTopics)
      .innerJoin(classes, eq(classes.id, classTopics.classId))
      .innerJoin(academicSections, eq(academicSections.id, classTopics.sectionId))
      .innerJoin(subjects, eq(subjects.id, classTopics.subjectId))
      .innerJoin(classLessons, eq(classLessons.id, classTopics.lessonId))
      .leftJoin(employees, eq(employees.id, classTopics.teacherId))
      .where(and(...filters))
      .orderBy(asc(classes.name), asc(academicSections.name), asc(subjects.name), asc(classLessons.name), asc(classTopics.name));
  }

  async saveTopics(tenantId: string, body: Record<string, unknown>, id?: string) {
    const classId = required(body.classId, "Class");
    const sectionId = required(body.sectionId, "Section");
    const subjectId = required(body.subjectId, "Subject");
    const lessonId = required(body.lessonId, "Lesson");
    await this.requireClass(tenantId, classId);
    await this.requireClassSection(tenantId, classId, sectionId);
    await this.requireSubject(tenantId, subjectId, classId);
    const lesson = await this.requireLesson(tenantId, lessonId);
    if (!(await this.lessonFitsClassSubject(tenantId, lesson, classId, subjectId))) {
      throw new BadRequestException("Lesson is required");
    }
    const names = this.lessonNames(body, "Topic name");
    if (id) {
      const current = await this.requireTopic(tenantId, id);
      const name = names[0];
      if (!name) throw new BadRequestException("Topic name is required");
      try {
        const [row] = await this.db
          .update(classTopics)
          .set({ classId, sectionId, subjectId, lessonId, name, updatedAt: new Date() })
          .where(and(eq(classTopics.id, current.id), eq(classTopics.tenantId, tenantId)))
          .returning({ id: classTopics.id });
        return row;
      } catch (error) {
        this.throwTopicConflict(error);
      }
    }
    if (!names.length) throw new BadRequestException("Topic name is required");
    const existing = await this.db
      .select({ name: classTopics.name })
      .from(classTopics)
      .where(and(eq(classTopics.tenantId, tenantId), eq(classTopics.lessonId, lessonId), eq(classTopics.sectionId, sectionId)));
    const have = new Set(existing.map((row) => row.name.toLowerCase()));
    const fresh = names.filter((name) => !have.has(name.toLowerCase()));
    if (!fresh.length) throw new ConflictException("That topic already exists for this lesson and section.");
    try {
      const rows = await this.db
        .insert(classTopics)
        .values(fresh.map((name) => ({ tenantId, classId, sectionId, subjectId, lessonId, name, updatedAt: new Date() })))
        .returning({ id: classTopics.id, name: classTopics.name });
      return { saved: rows.length };
    } catch (error) {
      this.throwTopicConflict(error);
    }
  }

  async deleteTopic(tenantId: string, id: string) {
    await this.requireTopic(tenantId, id);
    await this.db.delete(classTopics).where(and(eq(classTopics.id, id), eq(classTopics.tenantId, tenantId)));
    return { ok: true };
  }

  async listLessonPlans(tenantId: string, teacherId: string, classId?: string, sectionId?: string, subjectId?: string) {
    const teacher = teacherId?.trim();
    const classFilter = classId?.trim();
    const sectionFilter = sectionId?.trim();
    const subjectFilter = subjectId?.trim();
    if (!teacher) throw new BadRequestException("Teacher is required");
    await this.requireEmployee(tenantId, teacher);
    if (classFilter) await this.requireClass(tenantId, classFilter);
    if (classFilter && sectionFilter) await this.requireClassSection(tenantId, classFilter, sectionFilter);
    if (classFilter && subjectFilter) await this.requireSubject(tenantId, subjectFilter, classFilter);
    const filters = [eq(lessonPlans.tenantId, tenantId), eq(lessonPlans.teacherId, teacher)];
    if (classFilter) filters.push(eq(lessonPlans.classId, classFilter));
    if (sectionFilter) filters.push(eq(lessonPlans.sectionId, sectionFilter));
    if (subjectFilter) filters.push(eq(lessonPlans.subjectId, subjectFilter));
    const rows = await this.db
      .select({
        id: lessonPlans.id,
        teacherId: lessonPlans.teacherId,
        teacherName: employees.name,
        classId: lessonPlans.classId,
        className: classes.name,
        sectionId: lessonPlans.sectionId,
        sectionName: academicSections.name,
        subjectId: lessonPlans.subjectId,
        subjectName: subjects.name,
        lessonId: lessonPlans.lessonId,
        lessonName: classLessons.name,
        planDate: lessonPlans.planDate,
        lecture: lessonPlans.lecture,
        createdAt: lessonPlans.createdAt,
      })
      .from(lessonPlans)
      .innerJoin(employees, eq(employees.id, lessonPlans.teacherId))
      .innerJoin(classes, eq(classes.id, lessonPlans.classId))
      .innerJoin(academicSections, eq(academicSections.id, lessonPlans.sectionId))
      .innerJoin(subjects, eq(subjects.id, lessonPlans.subjectId))
      .innerJoin(classLessons, eq(classLessons.id, lessonPlans.lessonId))
      .where(and(...filters))
      .orderBy(desc(lessonPlans.planDate), desc(lessonPlans.createdAt));
    const ids = rows.map((row) => row.id);
    const links = ids.length
      ? await this.db
          .select({
            planId: lessonPlanTopics.planId,
            topicId: lessonPlanTopics.topicId,
            topicName: classTopics.name,
          })
          .from(lessonPlanTopics)
          .innerJoin(classTopics, eq(classTopics.id, lessonPlanTopics.topicId))
          .where(inArray(lessonPlanTopics.planId, ids))
          .orderBy(asc(classTopics.name))
      : [];
    const byPlan = new Map<string, Array<{ id: string; name: string }>>();
    for (const link of links) {
      const list = byPlan.get(link.planId) ?? [];
      list.push({ id: link.topicId, name: link.topicName });
      byPlan.set(link.planId, list);
    }
    return rows.map((row) => {
      const topics = byPlan.get(row.id) ?? [];
      return {
        ...row,
        topics,
        topicNames: topics.map((item) => item.name).join(", "),
        status: topics.length ? "complete" : "incomplete",
      };
    });
  }

  async saveLessonPlan(tenantId: string, body: Record<string, unknown>, id?: string) {
    const teacherId = required(body.teacherId, "Teacher");
    const classId = required(body.classId, "Class");
    const sectionId = required(body.sectionId, "Section");
    const subjectId = required(body.subjectId, "Subject");
    const lessonId = required(body.lessonId, "Lesson");
    const planDate = dateKey(body.planDate ?? body.date, "Date");
    const lecture = optionalText(body.lecture);
    await this.requireEmployee(tenantId, teacherId);
    await this.requireClass(tenantId, classId);
    await this.requireClassSection(tenantId, classId, sectionId);
    await this.requireSubject(tenantId, subjectId, classId);
    const lesson = await this.requireLesson(tenantId, lessonId);
    if (!(await this.lessonFitsClassSubject(tenantId, lesson, classId, subjectId))) {
      throw new BadRequestException("Lesson is required");
    }
    const topicIds = this.topicIdList(body);
    const topics = await this.requirePlanTopics(tenantId, topicIds, { classId, sectionId, subjectId, lessonId });
    const values = { teacherId, classId, sectionId, subjectId, lessonId, planDate, lecture, updatedAt: new Date() };
    return this.db.transaction(async (tx) => {
      let planId = id;
      if (id) {
        const current = await this.requireLessonPlan(tenantId, id);
        await tx.update(lessonPlans).set(values).where(and(eq(lessonPlans.id, current.id), eq(lessonPlans.tenantId, tenantId)));
        await tx.delete(lessonPlanTopics).where(eq(lessonPlanTopics.planId, current.id));
      } else {
        const [row] = await tx.insert(lessonPlans).values({ tenantId, ...values }).returning({ id: lessonPlans.id });
        planId = row.id;
      }
      if (!planId) throw new BadRequestException("Lesson plan is required");
      if (topics.length) {
        await tx.insert(lessonPlanTopics).values(topics.map((topic) => ({ tenantId, planId, topicId: topic.id })));
        await tx
          .update(classTopics)
          .set({ status: "complete", completedDate: planDate, teacherId, updatedAt: new Date() })
          .where(
            and(
              eq(classTopics.tenantId, tenantId),
              inArray(
                classTopics.id,
                topics.map((topic) => topic.id),
              ),
            ),
          );
      }
      await this.resetOrphanTopics(tx, tenantId);
      return { id: planId };
    });
  }

  async deleteLessonPlan(tenantId: string, id: string) {
    await this.requireLessonPlan(tenantId, id);
    await this.db.transaction(async (tx) => {
      await tx.delete(lessonPlans).where(and(eq(lessonPlans.id, id), eq(lessonPlans.tenantId, tenantId)));
      await this.resetOrphanTopics(tx, tenantId);
    });
    return { ok: true };
  }

  async listExams(tenantId: string) {
    const rows = await this.db.select().from(exams).where(eq(exams.tenantId, tenantId)).orderBy(desc(exams.startDate), desc(exams.createdAt));
    const counts = await this.db
      .select({ examId: examSubjects.examId, subjects: count() })
      .from(examSubjects)
      .where(eq(examSubjects.tenantId, tenantId))
      .groupBy(examSubjects.examId);
    const byExam = new Map(counts.map((row) => [row.examId, Number(row.subjects)]));
    return rows.map((row) => ({ ...row, subjectCount: byExam.get(row.id) ?? 0 }));
  }

  async createExam(tenantId: string, body: Record<string, unknown>) {
    const name = required(body.name, "Examination name");
    if (name.length > 120) throw new BadRequestException("Examination name must be 120 characters or less.");
    const startDate = dateKey(body.startDate, "Start date");
    const endDate = dateKey(body.endDate, "End date");
    if (startDate > endDate) throw new BadRequestException("The start date is after the end date");
    const [existing] = await this.db
      .select({ id: exams.id })
      .from(exams)
      .where(and(eq(exams.tenantId, tenantId), eq(exams.name, name)))
      .limit(1);
    if (existing) throw new ConflictException("An exam with this name already exists.");
    try {
      const [row] = await this.db
        .insert(exams)
        .values({ tenantId, name, startDate, endDate, status: "published", updatedAt: new Date() })
        .returning();
      return { ...row, subjectCount: 0 };
    } catch (error) {
      const cause = (error as { cause?: { code?: string }; code?: string }).cause;
      if (cause?.code === "23505" || (error as { code?: string }).code === "23505") {
        throw new ConflictException("An exam with this name already exists.");
      }
      throw error;
    }
  }

  async updateExam(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireExam(tenantId, id);
    const name = required(body.name, "Examination name");
    if (name.length > 120) throw new BadRequestException("Examination name must be 120 characters or less.");
    const startDate = dateKey(body.startDate, "Start date");
    const endDate = dateKey(body.endDate, "End date");
    if (startDate > endDate) throw new BadRequestException("The start date is after the end date");
    try {
      const [row] = await this.db
        .update(exams)
        .set({ name, startDate, endDate, updatedAt: new Date() })
        .where(eq(exams.id, id))
        .returning();
      return row;
    } catch (error) {
      const cause = (error as { cause?: { code?: string }; code?: string }).cause;
      if (cause?.code === "23505" || (error as { code?: string }).code === "23505") {
        throw new ConflictException("An exam with this name already exists.");
      }
      throw error;
    }
  }

  async deleteExam(tenantId: string, id: string) {
    await this.requireExam(tenantId, id);
    await this.db.delete(exams).where(eq(exams.id, id));
    return { ok: true };
  }

  async examSetup(tenantId: string, examId: string) {
    await this.requireExam(tenantId, examId);
    const catalog = await this.db
      .select({
        subjectId: subjects.id,
        subjectName: subjects.name,
        classId: classes.id,
        className: classes.name,
        defaultMarks: subjects.totalMarks,
      })
      .from(subjects)
      .innerJoin(classes, eq(classes.id, subjects.classId))
      .where(eq(subjects.tenantId, tenantId))
      .orderBy(asc(classes.name), asc(subjects.name));
    const chosen = await this.db
      .select({ subjectId: examSubjects.subjectId, totalMarks: examSubjects.totalMarks, examDate: examSubjects.examDate, startsAt: examSubjects.startsAt })
      .from(examSubjects)
      .where(and(eq(examSubjects.tenantId, tenantId), eq(examSubjects.examId, examId)));
    const chosenBySubject = new Map(chosen.map((row) => [row.subjectId, row]));
    return {
      subjects: catalog.map((row) => ({
        ...row,
        included: chosenBySubject.has(row.subjectId),
        totalMarks: chosenBySubject.get(row.subjectId)?.totalMarks ?? null,
        examDate: chosenBySubject.get(row.subjectId)?.examDate ?? null,
        startsAt: chosenBySubject.get(row.subjectId)?.startsAt ?? null,
      })),
      emptyMessage: catalog.length ? null : "No subjects assigned to this class yet.",
    };
  }

  async saveExamSetup(tenantId: string, examId: string, body: Record<string, unknown>) {
    const exam = await this.requireExam(tenantId, examId);
    const catalog = await this.examSetup(tenantId, examId);
    if (!catalog.subjects.length) throw new BadRequestException("No subjects assigned to this class yet.");
    const rows = Array.isArray(body.subjects) ? body.subjects : [];
    const known = new Map(catalog.subjects.map((row) => [row.subjectId, row]));
    const values = rows.flatMap((item) => {
      if (!item || typeof item !== "object") return [];
      const row = item as Record<string, unknown>;
      const subjectId = required(row.subjectId, "Subject");
      if (!known.has(subjectId) || row.included === false) return [];
      const total = row.totalMarks === null || row.totalMarks === "" || row.totalMarks === undefined ? null : Math.round(numberValue(row.totalMarks, "Total marks"));
      const examDate = typeof row.examDate === "string" && row.examDate ? row.examDate : null;
      const startsAt = typeof row.startsAt === "string" && row.startsAt ? row.startsAt : null;
      if (examDate && !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) throw new BadRequestException("Choose a date inside the exam");
      if (examDate && (examDate < exam.startDate || examDate > exam.endDate)) throw new BadRequestException("Choose a date inside the exam");
      if (startsAt && !examDate) throw new BadRequestException("Choose a date for the start time");
      if (startsAt && !/^([01]\d|2[0-3]):[0-5]\d$/.test(startsAt)) throw new BadRequestException("Choose a start time");
      return [{ tenantId, examId, subjectId, totalMarks: total, examDate, startsAt }];
    });
    await this.db.delete(examSubjects).where(and(eq(examSubjects.tenantId, tenantId), eq(examSubjects.examId, examId)));
    if (values.length) await this.db.insert(examSubjects).values(values);
    return { ok: true };
  }

  async examSchedule(tenantId: string) {
    const rows = await this.sittings(tenantId);
    return rows;
  }

  async dateSheet(tenantId: string, examId: string) {
    const exam = await this.requireExam(tenantId, examId);
    const rows = (await this.sittings(tenantId)).filter((row) => row.examId === examId);
    return { exam, rows };
  }

  async examMarkSheet(tenantId: string, examId: string, classId: string) {
    await this.requireExam(tenantId, examId);
    const classroom = await this.requireClass(tenantId, classId);
    const subjectRows = await this.examSubjectTotals(tenantId, examId, classId);
    if (!subjectRows.length) throw new BadRequestException("No subjects assigned to this class yet.");
    const people = await this.activeStudents(tenantId, classId);
    const marks = people.length
      ? await this.db
          .select({ studentId: examMarks.studentId, subjectId: examMarks.subjectId, obtained: examMarks.obtained })
          .from(examMarks)
          .where(and(eq(examMarks.tenantId, tenantId), eq(examMarks.examId, examId), inArray(examMarks.studentId, people.map((person) => person.id))))
      : [];
    return { className: classroom.name, subjects: subjectRows, students: people, marks };
  }

  async saveExamMarks(tenantId: string, examId: string, body: Record<string, unknown>) {
    await this.requireExam(tenantId, examId);
    const classId = required(body.classId, "Class");
    const sheet = await this.examMarkSheet(tenantId, examId, classId);
    const totals = new Map(sheet.subjects.map((subject) => [subject.subjectId, subject.total]));
    const people = new Set(sheet.students.map((student) => student.id));
    const incoming = Array.isArray(body.marks) ? body.marks : [];
    await this.db.transaction(async (tx) => {
      for (const item of incoming) {
        if (!item || typeof item !== "object") continue;
        const row = item as Record<string, unknown>;
        const studentId = required(row.studentId, "Student");
        const subjectId = required(row.subjectId, "Subject");
        if (!people.has(studentId) || !totals.has(subjectId)) throw new BadRequestException("That mark is outside this class sheet");
        if (row.obtained === "" || row.obtained === null || row.obtained === undefined) {
          await tx.delete(examMarks).where(and(eq(examMarks.examId, examId), eq(examMarks.studentId, studentId), eq(examMarks.subjectId, subjectId)));
          continue;
        }
        const obtained = numberValue(row.obtained, "Marks");
        const total = totals.get(subjectId) ?? 0;
        if (obtained > total) throw new BadRequestException(`Marks cannot be above ${total}`);
        await tx
          .insert(examMarks)
          .values({ tenantId, examId, studentId, subjectId, obtained: obtained.toFixed(2) })
          .onConflictDoUpdate({
            target: [examMarks.examId, examMarks.studentId, examMarks.subjectId],
            set: { obtained: obtained.toFixed(2) },
          });
      }
    });
    return { ok: true };
  }

  async deleteExamMarks(tenantId: string, examId: string, studentId?: string, subjectId?: string) {
    await this.requireExam(tenantId, examId);
    const filters = [eq(examMarks.tenantId, tenantId), eq(examMarks.examId, examId)];
    if (studentId) filters.push(eq(examMarks.studentId, studentId));
    if (subjectId) filters.push(eq(examMarks.subjectId, subjectId));
    await this.db.delete(examMarks).where(and(...filters));
    return { ok: true };
  }

  async examResult(tenantId: string, examId: string, registration: string) {
    const exam = await this.requireExam(tenantId, examId);
    const student = await this.studentByRegistration(tenantId, registration);
    const card = await this.oneResult(tenantId, exam, student);
    return card;
  }

  async recentResults(tenantId: string, registration: string, last: number) {
    const count = Math.min(4, Math.max(2, Math.round(last)));
    const student = await this.studentByRegistration(tenantId, registration);
    const list = await this.db.select().from(exams).where(eq(exams.tenantId, tenantId)).orderBy(desc(exams.startDate)).limit(count);
    const cards = [];
    for (const exam of list) cards.push(await this.oneResult(tenantId, exam, student));
    return { registration: student.registrationNo, name: student.name, exams: cards };
  }

  async resultSheet(tenantId: string, examId: string, classId: string) {
    const exam = await this.requireExam(tenantId, examId);
    const sheet = await this.examMarkSheet(tenantId, examId, classId);
    const settings = await this.readSettings(tenantId);
    const rows = sheet.students.map((student) => {
      const own = sheet.marks.filter((mark) => mark.studentId === student.id);
      const total = sheet.subjects.reduce((sum, subject) => sum + subject.total, 0);
      const obtained = own.length ? round2(own.reduce((sum, mark) => sum + Number(mark.obtained), 0)) : null;
      const percent = obtained === null || !total ? null : round2((obtained / total) * 100);
      const graded = percent === null ? null : this.overallStatus(percent, own.map((mark) => ({ percent: (Number(mark.obtained) / (sheet.subjects.find((subject) => subject.subjectId === mark.subjectId)?.total || 1)) * 100 })), settings);
      return {
        registrationNo: student.registrationNo,
        name: student.name,
        marks: sheet.subjects.map((subject) => {
          const mark = own.find((row) => row.subjectId === subject.subjectId);
          return { subjectId: subject.subjectId, obtained: mark ? Number(mark.obtained) : null };
        }),
        obtained,
        total,
        percent,
        grade: graded?.grade ?? null,
        status: graded?.status ?? null,
      };
    });
    return { exam, className: sheet.className, subjects: sheet.subjects, rows };
  }

  async blankAward(tenantId: string, examId: string, classId: string) {
    const exam = await this.requireExam(tenantId, examId);
    const sheet = await this.examMarkSheet(tenantId, examId, classId);
    return { exam, className: sheet.className, subjects: sheet.subjects, students: sheet.students };
  }

  async testSheet(tenantId: string, classId: string, subjectId: string, dateRaw: string) {
    const date = dateKey(dateRaw);
    const classroom = await this.requireClass(tenantId, classId);
    const subject = await this.requireSubject(tenantId, subjectId, classId);
    const people = await this.activeStudents(tenantId, classId);
    const [test] = await this.db
      .select()
      .from(classTests)
      .where(and(eq(classTests.tenantId, tenantId), eq(classTests.classId, classId), eq(classTests.subjectId, subjectId), eq(classTests.testDate, date)))
      .limit(1);
    const marks = test
      ? await this.db.select().from(classTestMarks).where(eq(classTestMarks.testId, test.id))
      : [];
    return {
      className: classroom.name,
      subjectName: subject.name,
      date,
      totalMarks: test ? Number(test.totalMarks) : subject.totalMarks,
      saved: Boolean(test),
      students: people.map((person) => ({
        ...person,
        obtained: marks.find((mark) => mark.studentId === person.id)?.obtained ?? "",
      })),
    };
  }

  async saveTest(tenantId: string, body: Record<string, unknown>) {
    const classId = required(body.classId, "Class");
    const subjectId = required(body.subjectId, "Subject");
    const date = dateKey(body.date);
    await this.requireSubject(tenantId, subjectId, classId);
    const total = numberValue(body.totalMarks, "Total marks");
    if (total <= 0) throw new BadRequestException("Total marks must be more than zero");
    const people = await this.activeStudents(tenantId, classId);
    const incoming = Array.isArray(body.marks) ? body.marks : [];
    const byStudent = new Map<string, number>();
    for (const item of incoming) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const studentId = required(row.studentId, "Student");
      if (!people.some((person) => person.id === studentId)) throw new BadRequestException("That student is not in this class");
      if (row.obtained === "" || row.obtained === null || row.obtained === undefined) continue;
      const obtained = numberValue(row.obtained, "Obtained marks");
      if (obtained > total) throw new BadRequestException(`Marks cannot be above ${total}`);
      byStudent.set(studentId, obtained);
    }
    const [existing] = await this.db
      .select()
      .from(classTests)
      .where(and(eq(classTests.tenantId, tenantId), eq(classTests.classId, classId), eq(classTests.subjectId, subjectId), eq(classTests.testDate, date)))
      .limit(1);
    await this.db.transaction(async (tx) => {
      const testId = existing
        ? existing.id
        : (await tx.insert(classTests).values({ tenantId, classId, subjectId, testDate: date, totalMarks: total.toFixed(2) }).returning({ id: classTests.id }))[0].id;
      if (existing) {
        await tx.update(classTests).set({ totalMarks: total.toFixed(2) }).where(eq(classTests.id, existing.id));
        await tx.delete(classTestMarks).where(eq(classTestMarks.testId, existing.id));
      }
      if (byStudent.size) {
        await tx.insert(classTestMarks).values([...byStudent.entries()].map(([studentId, obtained]) => ({ testId, studentId, obtained: obtained.toFixed(2) })));
      }
    });
    return { message: existing ? "Test updated." : "Test saved." };
  }

  async deleteTest(tenantId: string, classId: string, subjectId: string, dateRaw: string) {
    const date = dateKey(dateRaw);
    const [test] = await this.db
      .select({ id: classTests.id })
      .from(classTests)
      .where(and(eq(classTests.tenantId, tenantId), eq(classTests.classId, classId), eq(classTests.subjectId, subjectId), eq(classTests.testDate, date)))
      .limit(1);
    if (!test) throw new NotFoundException("No test results found for this class.");
    await this.db.delete(classTests).where(eq(classTests.id, test.id));
    return { ok: true };
  }

  async testResults(tenantId: string, filters: { classId?: string; subjectId?: string; registration?: string; from?: string; to?: string }) {
    const where = [eq(classTests.tenantId, tenantId)];
    if (filters.classId) where.push(eq(classTests.classId, filters.classId));
    if (filters.subjectId) where.push(eq(classTests.subjectId, filters.subjectId));
    if (filters.registration) where.push(eq(students.registrationNo, filters.registration.trim()));
    if (filters.from) where.push(gte(classTests.testDate, dateKey(filters.from, "From")));
    if (filters.to) where.push(lte(classTests.testDate, dateKey(filters.to, "To")));
    const rows = await this.db
      .select({
        registrationNo: students.registrationNo,
        name: students.name,
        className: classes.name,
        subjectName: subjects.name,
        date: classTests.testDate,
        total: classTests.totalMarks,
        obtained: classTestMarks.obtained,
      })
      .from(classTestMarks)
      .innerJoin(classTests, eq(classTests.id, classTestMarks.testId))
      .innerJoin(students, eq(students.id, classTestMarks.studentId))
      .innerJoin(classes, eq(classes.id, classTests.classId))
      .innerJoin(subjects, eq(subjects.id, classTests.subjectId))
      .where(and(...where))
      .orderBy(desc(classTests.testDate), asc(students.registrationNo));
    return rows.map((row) => ({
      ...row,
      total: Number(row.total),
      obtained: Number(row.obtained),
      percent: round2((Number(row.obtained) / Number(row.total)) * 100),
    }));
  }

  async testPerformance(tenantId: string, classId: string) {
    const classroom = await this.requireClass(tenantId, classId);
    const settings = await this.readSettings(tenantId);
    const rows = await this.testResults(tenantId, { classId });
    if (!rows.length) return { className: classroom.name, message: "No test results found for this class.", students: [], subjects: [] };
    const byStudent = new Map<string, { registrationNo: string; name: string; percents: number[]; strong: string[]; weak: string[] }>();
    const bySubject = new Map<string, { strong: number; total: number }>();
    for (const row of rows) {
      const person = byStudent.get(row.registrationNo) ?? { registrationNo: row.registrationNo, name: row.name, percents: [], strong: [], weak: [] };
      person.percents.push(row.percent);
      if (row.percent >= settings.strongFrom && !person.strong.includes(row.subjectName)) person.strong.push(row.subjectName);
      if (row.percent < settings.weakBelow && !person.weak.includes(row.subjectName)) person.weak.push(row.subjectName);
      byStudent.set(row.registrationNo, person);
      const subject = bySubject.get(row.subjectName) ?? { strong: 0, total: 0 };
      subject.total += 1;
      if (row.percent >= settings.strongFrom) subject.strong += 1;
      bySubject.set(row.subjectName, subject);
    }
    return {
      className: classroom.name,
      message: null,
      weakBelow: settings.weakBelow,
      strongFrom: settings.strongFrom,
      students: [...byStudent.values()].map((person) => ({
        registrationNo: person.registrationNo,
        name: person.name,
        strongSubjects: person.strong,
        weakSubjects: person.weak,
        averagePercent: round2(person.percents.reduce((sum, value) => sum + value, 0) / person.percents.length),
      })),
      subjects: [...bySubject.entries()].map(([name, value]) => ({ name, strongPercent: round2((value.strong / value.total) * 100) })),
    };
  }

  async reportCard(tenantId: string, registration: string, examId?: string) {
    const student = await this.studentByRegistration(tenantId, registration);
    const settings = await this.readSettings(tenantId);
    const classmates = await this.activeStudents(tenantId, student.classId);
    const attendance = await this.db
      .select({ status: attendanceRecords.status })
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.tenantId, tenantId), eq(attendanceRecords.studentId, student.id)));
    const attendancePercent = attendance.length ? round2((attendance.filter((row) => row.status === "present").length / attendance.length) * 100) : null;
    let examList = await this.db.select().from(exams).where(eq(exams.tenantId, tenantId)).orderBy(desc(exams.startDate));
    if (examId) {
      examList = examList.filter((exam) => exam.id === examId);
      if (!examList.length) throw new NotFoundException("Exam not found");
    }
    const cognitive = [];
    for (const exam of examList) {
      const card = await this.oneResult(tenantId, exam, student);
      if (!card.empty) cognitive.push(card);
    }
    const tests = await this.testResults(tenantId, { registration: student.registrationNo });
    const testPercent = tests.length ? round2(tests.reduce((sum, row) => sum + row.percent, 0) / tests.length) : null;
    const examPercent = cognitive.length ? round2(cognitive.reduce((sum, card) => sum + (card.percent ?? 0), 0) / cognitive.length) : null;
    const affective = await this.domainBlock(tenantId, student.id, "affective", affectiveTraits);
    const psychomotor = await this.domainBlock(tenantId, student.id, "psychomotor", psychomotorTraits);
    const rated = [
      attendancePercent === null ? null : { name: "Attendance", percent: attendancePercent },
      examPercent === null ? null : { name: "Exams", percent: examPercent },
      testPercent === null ? null : { name: "Class tests", percent: testPercent },
      affective.percent === null ? null : { name: "Affective", percent: affective.percent },
      psychomotor.percent === null ? null : { name: "Psychomotor", percent: psychomotor.percent },
    ].filter((section): section is { name: string; percent: number } => section !== null);
    const overallPercent = rated.length ? round2(rated.reduce((sum, section) => sum + section.percent, 0) / rated.length) : null;
    const overall = overallPercent === null ? null : this.overallStatus(overallPercent, [], settings);
    const ranks = await Promise.all(classmates.map(async (person) => ({ id: person.id, percent: (await this.sectionPercents(tenantId, person.id, person.registrationNo)).overall })));
    const ranked = ranks.filter((row) => row.percent !== null).sort((a, b) => (b.percent ?? 0) - (a.percent ?? 0));
    const position = overallPercent === null ? null : ranked.findIndex((row) => row.id === student.id) + 1;
    const percents = ranked.map((row) => row.percent ?? 0);
    if (examId) {
      await this.logResultCard(tenantId, { examId, mode: "student", studentId: student.id, classId: student.classId });
    }
    return {
      exam: examList.length === 1 ? { id: examList[0].id, name: examList[0].name } : null,
      student: {
        registrationNo: student.registrationNo,
        name: student.name,
        className: student.className,
        dateOfBirth: student.dateOfBirth,
        gender: student.gender,
        admissionDate: student.admissionDate,
      },
      attendance: attendancePercent === null ? "not rated" : `${attendancePercent}%`,
      exams: cognitive,
      classTests: tests,
      affective,
      psychomotor,
      ratedSections: rated,
      unmarkedSections: [
        attendancePercent === null ? "Attendance" : null,
        examPercent === null ? "Exams" : null,
        testPercent === null ? "Class tests" : null,
        affective.percent === null ? "Affective" : null,
        psychomotor.percent === null ? "Psychomotor" : null,
      ].filter((name): name is string => name !== null),
      overallPercent,
      grade: overall?.grade ?? "not rated",
      status: overall?.status ?? "not rated",
      outOf5: overallPercent === null ? "not rated" : round1(overallPercent / 20),
      position,
      classComparison: percents.length
        ? {
            strength: classmates.length,
            average: round2(percents.reduce((sum, value) => sum + value, 0) / percents.length),
            max: round2(Math.max(...percents)),
            min: round2(Math.min(...percents)),
            position,
          }
        : null,
    };
  }

  async progressReport(tenantId: string, classId: string, examId?: string) {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(classId)) {
      throw new BadRequestException("Choose a class");
    }
    const classroom = await this.requireClass(tenantId, classId);
    const people = await this.activeStudents(tenantId, classroom.id);
    let examList = await this.db.select().from(exams).where(eq(exams.tenantId, tenantId)).orderBy(asc(exams.startDate));
    if (examId) {
      examList = examList.filter((exam) => exam.id === examId);
      if (!examList.length) throw new NotFoundException("Exam not found");
    }
    if (!people.length) {
      if (examId) await this.logResultCard(tenantId, { examId, mode: "class", classId: classroom.id });
      return {
        className: classroom.name,
        exam: examList.length === 1 ? { id: examList[0].id, name: examList[0].name } : null,
        exams: examList.map((exam) => exam.name),
        students: [],
        message: "No active students.",
      };
    }
    const settings = await this.readSettings(tenantId);
    const students = [];
    for (const person of people) {
      const full = await this.studentById(tenantId, person.id);
      const sections = await this.sectionPercents(tenantId, person.id, person.registrationNo);
      const affective = await this.domainBlock(tenantId, person.id, "affective", affectiveTraits);
      const psychomotor = await this.domainBlock(tenantId, person.id, "psychomotor", psychomotorTraits);
      const examRows = [];
      for (const exam of examList) {
        const card = await this.oneResult(tenantId, exam, full);
        examRows.push({
          name: exam.name,
          percent: card.empty ? null : card.percent,
          grade: card.empty ? null : card.grade,
          status: card.empty ? null : card.status,
        });
      }
      const graded = sections.overall === null ? null : this.overallStatus(sections.overall, [], settings);
      students.push({
        registrationNo: person.registrationNo,
        name: person.name,
        attendancePercent: sections.attendancePercent,
        testPercent: sections.testPercent,
        affectivePercent: affective.percent,
        psychomotorPercent: psychomotor.percent,
        overallPercent: sections.overall,
        grade: graded?.grade ?? "not rated",
        exams: examRows,
      });
    }
    if (examId) await this.logResultCard(tenantId, { examId, mode: "class", classId: classroom.id });
    return {
      className: classroom.name,
      exam: examList.length === 1 ? { id: examList[0].id, name: examList[0].name } : null,
      exams: examList.map((exam) => exam.name),
      students,
      message: null,
    };
  }

  async logResultCard(tenantId: string, input: { examId: string; mode: "student" | "class"; studentId?: string | null; classId?: string | null }) {
    await this.requireExam(tenantId, input.examId);
    if (input.mode !== "student" && input.mode !== "class") throw new BadRequestException("Choose Student Wise or Class Wise.");
    const [row] = await this.db
      .insert(resultCardRuns)
      .values({
        tenantId,
        examId: input.examId,
        mode: input.mode,
        studentId: input.studentId ?? null,
        classId: input.classId ?? null,
      })
      .returning({ id: resultCardRuns.id });
    return row;
  }

  async listTemplates(tenantId: string) {
    const rows = await this.db
      .select()
      .from(certificateTemplates)
      .where(eq(certificateTemplates.tenantId, tenantId))
      .orderBy(asc(certificateTemplates.name));
    if (rows.length) return rows;
    const [created] = await this.db.insert(certificateTemplates).values({ tenantId, ...defaultCertificateTemplate }).returning();
    return [created];
  }

  async saveTemplate(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = this.templateValues(body);
    try {
      if (!id) {
        const [row] = await this.db.insert(certificateTemplates).values({ tenantId, ...values }).returning();
        return row;
      }
      const [row] = await this.db
        .update(certificateTemplates)
        .set(values)
        .where(and(eq(certificateTemplates.id, id), eq(certificateTemplates.tenantId, tenantId)))
        .returning();
      if (!row) throw new NotFoundException("Template not found");
      return row;
    } catch (error) {
      if (this.unique(error)) throw new ConflictException("A template with this name already exists.");
      throw error;
    }
  }

  async deleteTemplate(tenantId: string, id: string) {
    const rows = await this.listTemplates(tenantId);
    if (rows.length <= 1) throw new BadRequestException("Keep at least one certificate template.");
    const [row] = await this.db
      .delete(certificateTemplates)
      .where(and(eq(certificateTemplates.id, id), eq(certificateTemplates.tenantId, tenantId)))
      .returning({ id: certificateTemplates.id });
    if (!row) throw new NotFoundException("Template not found");
    return { ok: true };
  }

  async listCertificates(tenantId: string) {
    const rows = await this.db
      .select({
        id: certificates.id,
        template: certificates.template,
        recipientType: certificates.recipientType,
        studentName: students.name,
        employeeName: employees.name,
        certificateDate: certificates.certificateDate,
        reason: certificates.reason,
      })
      .from(certificates)
      .leftJoin(students, eq(students.id, certificates.studentId))
      .leftJoin(employees, eq(employees.id, certificates.employeeId))
      .where(eq(certificates.tenantId, tenantId))
      .orderBy(desc(certificates.certificateDate));
    return rows.map((row) => ({
      ...row,
      recipient: row.recipientType === "student" ? row.studentName : row.employeeName,
    }));
  }

  async createCertificate(tenantId: string, body: Record<string, unknown>) {
    const recipientType = required(body.recipientType, "Recipient type");
    if (recipientType !== "student" && recipientType !== "staff") {
      throw new BadRequestException("Recipient type must be student or staff");
    }
    const templates = await this.listTemplates(tenantId);
    const templateName = optionalText(body.template) ?? templates[0]?.name ?? defaultCertificateTemplate.name;
    if (!templates.some((item) => item.name.toLowerCase() === templateName.toLowerCase())) {
      throw new BadRequestException("Choose a certificate template");
    }
    const studentId = recipientType === "student" ? required(body.studentId, "Student") : null;
    const employeeId = recipientType === "staff" ? required(body.employeeId, "Staff") : null;
    if (studentId) await this.studentById(tenantId, studentId);
    if (employeeId) await this.requireEmployee(tenantId, employeeId);
    const [row] = await this.db
      .insert(certificates)
      .values({
        tenantId,
        template: templateName,
        recipientType,
        studentId,
        employeeId,
        reason: required(body.reason, "Reason"),
        certificateDate: dateKey(body.date, "Certificate date"),
        conduct: conductGrade(body.conduct),
        duesNote: duesNote(body.duesNote),
      })
      .returning({ id: certificates.id });
    return row;
  }

  async certificatePrint(tenantId: string, id: string) {
    const [row] = await this.db.select().from(certificates).where(and(eq(certificates.id, id), eq(certificates.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Certificate not found");
    const templates = await this.listTemplates(tenantId);
    const template = templates.find((item) => item.name.toLowerCase() === row.template.toLowerCase());
    const [institute] = await this.db.select({ name: institutes.name }).from(institutes).where(eq(institutes.tenantId, tenantId)).limit(1);
    if (row.recipientType === "student" && row.studentId) {
      const student = await this.studentById(tenantId, row.studentId);
      return {
        template: row.template,
        recipientType: row.recipientType,
        date: row.certificateDate,
        reason: row.reason,
        conduct: row.conduct,
        duesNote: row.duesNote,
        name: student.name,
        fatherName: student.fatherName,
        admissionNumber: student.registrationNo,
        className: student.className,
        dateOfBirth: student.dateOfBirth,
        admissionDate: student.admissionDate,
        text: this.renderCertificate(template?.body ?? defaultCertificateTemplate.body, {
          name: student.name,
          father: student.fatherName ?? "",
          admissionNumber: student.registrationNo,
          className: student.className,
          dateOfBirth: student.dateOfBirth ?? "",
          admissionDate: student.admissionDate,
          date: row.certificateDate,
          reason: row.reason,
          conduct: row.conduct,
          dues: row.duesNote,
          institute: institute?.name ?? "",
        }),
      };
    }
    const employee = row.employeeId ? await this.requireEmployee(tenantId, row.employeeId) : null;
    const name = employee?.name ?? "N/A";
    return {
      template: row.template,
      recipientType: row.recipientType,
      date: row.certificateDate,
      reason: row.reason,
      conduct: row.conduct,
      duesNote: row.duesNote,
      name,
      text: this.renderCertificate(template?.body ?? defaultCertificateTemplate.body, {
        name,
        father: "",
        admissionNumber: "",
        className: "",
        dateOfBirth: "",
        admissionDate: "",
        date: row.certificateDate,
        reason: row.reason,
        conduct: row.conduct,
        dues: row.duesNote,
        institute: institute?.name ?? "",
      }),
    };
  }

  async admissionLetter(tenantId: string, studentId: string, reveal: boolean, actorId?: string | null) {
    const student = await this.studentById(tenantId, studentId);
    const frame = await this.letterFrame(tenantId, "student");
    const login = await this.studentPortal(tenantId, student.id, `s${student.registrationNo.replace(/[^a-z0-9]/gi, "").toLowerCase() || "student"}`, reveal);
    const serial = await this.ensureAdmissionSerial(tenantId, student.id, actorId);
    const webUrl = frame.portalLoginUrl || frame.instituteWebsite || "";
    const androidUrl = frame.androidAppUrl || webUrl;
    const iosUrl = frame.iosAppUrl || webUrl;
    const webQr = webUrl || (login.username ? `nepatronix:portal:${login.username}` : "");
    const [webQrDataUrl, androidQrDataUrl, iosQrDataUrl] = await Promise.all([
      webQr ? QRCode.toDataURL(webQr, { margin: 1, width: 180 }) : Promise.resolve(null),
      androidUrl ? QRCode.toDataURL(androidUrl, { margin: 1, width: 180 }) : Promise.resolve(webQr ? QRCode.toDataURL(webQr, { margin: 1, width: 180 }) : null),
      iosUrl ? QRCode.toDataURL(iosUrl, { margin: 1, width: 180 }) : Promise.resolve(webQr ? QRCode.toDataURL(webQr, { margin: 1, width: 180 }) : null),
    ]);
    return {
      title: "Admission Letter",
      studentId: student.id,
      serialNo: serial,
      photoUrl: student.photoUrl,
      status: student.status,
      name: student.name,
      registrationNo: student.registrationNo,
      className: student.className,
      dateOfBirth: this.formatDate(student.dateOfBirth, frame.dateFormat),
      admissionDate: this.formatDate(student.admissionDate, frame.dateFormat),
      birthId: student.birthId || "",
      gender: this.prettyLabel(student.gender),
      religion: student.religion || "",
      discount: this.discountLabel(student.discountType, student.discountPercent, student.discountAmount),
      address: student.address || "",
      identificationMark: student.identificationMark || "",
      bloodGroup: student.bloodGroup || "",
      disease: student.disease || "",
      caste: student.caste || "",
      orphan: this.prettyLabel(student.orphan),
      osc: this.prettyLabel(student.osc),
      previousSchool: student.previousSchool || "",
      previousId: student.previousId || "",
      note: student.note || "",
      familyName: student.familyName || "",
      siblings: student.siblings || "",
      fatherName: student.fatherName || "",
      fatherNationalId: student.fatherNationalId || "",
      fatherEducation: student.fatherEducation || "",
      fatherMobile: student.fatherMobile || "",
      fatherOccupation: student.fatherOccupation || "",
      fatherProfession: student.fatherProfession || "",
      fatherIncome: student.fatherIncome || "",
      motherName: student.motherName || "",
      motherNationalId: student.motherNationalId || "",
      motherEducation: student.motherEducation || "",
      motherMobile: student.motherMobile || "",
      motherOccupation: student.motherOccupation || "",
      motherProfession: student.motherProfession || "",
      motherIncome: student.motherIncome || "",
      username: login.username,
      password: login.password,
      passwordNote: login.passwordNote,
      webQrDataUrl,
      androidQrDataUrl,
      iosQrDataUrl,
      qrDataUrl: webQrDataUrl,
      lines: [
        `Registration ${student.registrationNo}`,
        `Class ${student.className}`,
        `Guardian ${student.fatherName || "—"}`,
        `Admitted ${this.formatDate(student.admissionDate, frame.dateFormat)}`,
      ],
      instituteName: frame.instituteName,
      institutePhone: frame.institutePhone,
      instituteLogo: frame.instituteLogo,
      instituteWebsite: frame.instituteWebsite,
      instituteEmail: frame.instituteEmail,
      instituteTagline: frame.instituteTagline,
      rules: frame.rules,
    };
  }

  async admissionLetterFor(user: AuthUser, studentId: string, reveal: boolean) {
    if (user.role === "student" || user.role === "parent") {
      const linked = await linkedStudentIds(this.db, user);
      if (!linked.has(studentId)) throw new ForbiddenException("That student record is not linked to this login.");
    }
    return this.admissionLetter(user.tenantId, studentId, reveal, user.id);
  }

  async assertOwnRegistration(user: AuthUser, registration: string) {
    if (user.role !== "student" && user.role !== "parent") return;
    const [row] = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.tenantId, user.tenantId), eq(students.registrationNo, registration.trim())))
      .limit(1);
    if (!row) throw new NotFoundException("Student not found");
    const linked = await linkedStudentIds(this.db, user);
    if (!linked.has(row.id)) throw new ForbiddenException("That student record is not linked to this login.");
  }

  async jobLetter(tenantId: string, employeeId: string, reveal: boolean, actorId?: string | null) {
    const [employee] = await this.db
      .select()
      .from(employees)
      .where(and(eq(employees.id, employeeId), eq(employees.tenantId, tenantId)))
      .limit(1);
    if (!employee) throw new NotFoundException("Employee not found");
    const frame = await this.letterFrame(tenantId, "employee");
    const slug = employee.name.replace(/[^a-z0-9]/gi, "").toLowerCase().slice(0, 16) || "staff";
    const login = await this.employeePortal(tenantId, employee.id, `e${slug}`, reveal);
    const serial = await this.ensureJobSerial(tenantId, employee.id, actorId);
    const webUrl = frame.portalLoginUrl || frame.instituteWebsite || "";
    const androidUrl = frame.androidAppUrl || webUrl;
    const iosUrl = frame.iosAppUrl || webUrl;
    const webQr = webUrl || (login.username ? `nepatronix:portal:${login.username}` : "");
    const [webQrDataUrl, androidQrDataUrl, iosQrDataUrl] = await Promise.all([
      webQr ? QRCode.toDataURL(webQr, { margin: 1, width: 180 }) : Promise.resolve(null),
      androidUrl ? QRCode.toDataURL(androidUrl, { margin: 1, width: 180 }) : Promise.resolve(webQr ? QRCode.toDataURL(webQr, { margin: 1, width: 180 }) : null),
      iosUrl ? QRCode.toDataURL(iosUrl, { margin: 1, width: 180 }) : Promise.resolve(webQr ? QRCode.toDataURL(webQr, { margin: 1, width: 180 }) : null),
    ]);
    const salary = Number(employee.monthlySalary);
    const salaryLabel = Number.isFinite(salary)
      ? `${frame.currencySymbol} ${salary.toLocaleString("en-US", { maximumFractionDigits: 0 })}`
      : "";
    const role = employee.staffRole.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());
    return {
      title: "Job Letter",
      employeeId: employee.id,
      serialNo: serial,
      photoUrl: employee.photoUrl,
      status: employee.status,
      name: employee.name,
      staffCode: employee.staffCode,
      designation: role,
      fatherOrHusband: employee.fatherOrHusband || "",
      fatherOrHusbandRelation: employee.fatherOrHusbandRelation || "",
      nationalId: employee.nationalId || "",
      monthlySalary: salaryLabel,
      joiningDate: this.formatDate(employee.joiningDate, frame.dateFormat),
      dateOfBirth: this.formatDate(employee.dateOfBirth, frame.dateFormat),
      gender: this.prettyLabel(employee.gender),
      religion: employee.religion || "",
      bloodGroup: employee.bloodGroup || "",
      experience: employee.experience || "",
      education: employee.education || "",
      phone: employee.phone || "",
      email: employee.email || "",
      address: employee.address || "",
      username: login.username,
      password: login.password,
      passwordNote: login.passwordNote,
      loginUrl: webUrl,
      webQrDataUrl,
      androidQrDataUrl,
      iosQrDataUrl,
      ...frame,
    };
  }

  async deleteCertificate(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: certificates.id }).from(certificates).where(and(eq(certificates.id, id), eq(certificates.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Certificate not found");
    await this.db.delete(certificates).where(eq(certificates.id, id));
    return { ok: true };
  }

  private async oneResult(
    tenantId: string,
    exam: { id: string; name: string; startDate: string; endDate: string },
    student: { id: string; name: string; registrationNo: string; gender: string | null; classId: string },
  ) {
    const subjectRows = await this.examSubjectTotals(tenantId, exam.id, student.classId);
    const marks = await this.db
      .select({ subjectId: examMarks.subjectId, obtained: examMarks.obtained })
      .from(examMarks)
      .where(and(eq(examMarks.tenantId, tenantId), eq(examMarks.examId, exam.id), eq(examMarks.studentId, student.id)));
    if (!marks.length) {
      return { examId: exam.id, examName: exam.name, startDate: exam.startDate, endDate: exam.endDate, empty: true, message: "NO EXAM DATA FOUND YET.", subjects: [], percent: null, grade: null, status: null, sentence: null };
    }
    const settings = await this.readSettings(tenantId);
    const lines = subjectRows.map((subject) => {
      const mark = marks.find((row) => row.subjectId === subject.subjectId);
      if (!mark) return { ...subject, obtained: null, percent: null, grade: null, status: "not rated" };
      const percent = round2((Number(mark.obtained) / subject.total) * 100);
      const graded = this.subjectStatus(percent, settings);
      return { ...subject, obtained: Number(mark.obtained), percent, grade: graded.grade, status: graded.status };
    });
    const marked = lines.filter((line) => line.obtained !== null);
    const obtained = marked.reduce((sum, line) => sum + (line.obtained ?? 0), 0);
    const total = marked.reduce((sum, line) => sum + line.total, 0);
    const percent = round2((obtained / total) * 100);
    const overall = this.overallStatus(percent, marked.map((line) => ({ percent: line.percent ?? 0 })), settings);
    const pronoun = student.gender?.toLowerCase() === "female" ? "She" : student.gender?.toLowerCase() === "male" ? "He" : "He/She";
    return {
      examId: exam.id,
      examName: exam.name,
      startDate: exam.startDate,
      endDate: exam.endDate,
      empty: false,
      message: null,
      registrationNo: student.registrationNo,
      name: student.name,
      subjects: lines,
      obtained: round2(obtained),
      total,
      percent,
      grade: overall.grade,
      status: overall.status,
      sentence: `${pronoun} Scored ${round2(obtained)} out of ${total}… Grade ${overall.grade}… Overall status is ${overall.status}.`,
    };
  }

  private subjectStatus(percent: number, settings: Settings) {
    const band = gradeFor(percent, settings.bands);
    const failed = percent <= settings.subjectFailAt || !band.pass;
    return { grade: band.grade, status: failed ? "FAIL" : "PASS" };
  }

  private overallStatus(percent: number, subjects: Array<{ percent: number }>, settings: Settings) {
    const band = gradeFor(percent, settings.bands);
    const failedSubjects = subjects.filter((subject) => subject.percent <= settings.subjectFailAt).length;
    const failed = percent <= settings.overallFailAt || failedSubjects >= settings.failSubjectCount || !band.pass;
    return { grade: failed ? "F" : band.grade, status: failed ? "FAIL" : "PASS" };
  }

  private async sectionPercents(tenantId: string, studentId: string, registration: string) {
    const attendance = await this.db
      .select({ status: attendanceRecords.status })
      .from(attendanceRecords)
      .where(and(eq(attendanceRecords.tenantId, tenantId), eq(attendanceRecords.studentId, studentId)));
    const attendancePercent = attendance.length ? round2((attendance.filter((row) => row.status === "present").length / attendance.length) * 100) : null;
    const tests = await this.testResults(tenantId, { registration });
    const testPercent = tests.length ? round2(tests.reduce((sum, row) => sum + row.percent, 0) / tests.length) : null;
    const examList = await this.db.select().from(exams).where(eq(exams.tenantId, tenantId));
    const examPercents: number[] = [];
    const person = await this.studentById(tenantId, studentId);
    for (const exam of examList) {
      const card = await this.oneResult(tenantId, exam, person);
      if (!card.empty && card.percent !== null) examPercents.push(card.percent);
    }
    const examPercent = examPercents.length ? round2(examPercents.reduce((sum, value) => sum + value, 0) / examPercents.length) : null;
    const affective = await this.domainBlock(tenantId, studentId, "affective", affectiveTraits);
    const psychomotor = await this.domainBlock(tenantId, studentId, "psychomotor", psychomotorTraits);
    const rated = [attendancePercent, examPercent, testPercent, affective.percent, psychomotor.percent].filter((value): value is number => value !== null);
    return { attendancePercent, examPercent, testPercent, overall: rated.length ? round2(rated.reduce((sum, value) => sum + value, 0) / rated.length) : null };
  }

  private async domainBlock(tenantId: string, studentId: string, domain: "affective" | "psychomotor", names: string[]) {
    const rows = await this.db
      .select({ trait: behaviourRatings.trait, rating: behaviourRatings.rating })
      .from(behaviourRatings)
      .where(and(eq(behaviourRatings.tenantId, tenantId), eq(behaviourRatings.studentId, studentId), eq(behaviourRatings.domain, domain)));
    const byTrait = new Map(rows.map((row) => [row.trait, row.rating]));
    const rated = names.filter((name) => byTrait.has(name));
    const percent = rated.length ? round2((rated.reduce((sum, name) => sum + (byTrait.get(name) ?? 0), 0) / (rated.length * 5)) * 100) : null;
    return {
      label: percent === null ? "not rated" : `${percent}%`,
      percent,
      traits: names.map((name) => ({ name, rating: byTrait.get(name) ?? null })),
    };
  }

  private async readSettings(tenantId: string): Promise<Settings> {
    const row = await this.settings(tenantId);
    return row;
  }

  private async examSubjectTotals(tenantId: string, examId: string, classId: string) {
    const rows = await this.db
      .select({
        subjectId: subjects.id,
        subjectName: subjects.name,
        defaultMarks: subjects.totalMarks,
        examTotal: examSubjects.totalMarks,
      })
      .from(examSubjects)
      .innerJoin(subjects, eq(subjects.id, examSubjects.subjectId))
      .where(and(eq(examSubjects.tenantId, tenantId), eq(examSubjects.examId, examId), eq(subjects.classId, classId)));
    return rows.map((row) => ({ subjectId: row.subjectId, subjectName: row.subjectName, total: row.examTotal ?? row.defaultMarks }));
  }

  private async sittings(tenantId: string) {
    const rows = await this.db
      .select({
        examId: exams.id,
        examName: exams.name,
        startDate: exams.startDate,
        endDate: exams.endDate,
        className: classes.name,
        subjectName: subjects.name,
        examDate: examSubjects.examDate,
        startsAt: examSubjects.startsAt,
        totalMarks: examSubjects.totalMarks,
        defaultMarks: subjects.totalMarks,
      })
      .from(examSubjects)
      .innerJoin(exams, eq(exams.id, examSubjects.examId))
      .innerJoin(subjects, eq(subjects.id, examSubjects.subjectId))
      .innerJoin(classes, eq(classes.id, subjects.classId))
      .where(eq(examSubjects.tenantId, tenantId));
    return rows
      .map((row) => ({
        examId: row.examId,
        examName: row.examName,
        startDate: row.startDate,
        endDate: row.endDate,
        className: row.className,
        subjectName: row.subjectName,
        examDate: row.examDate,
        startsAt: row.startsAt,
        total: row.totalMarks ?? row.defaultMarks,
      }))
      .sort((a, b) => {
        const date = (a.examDate ?? "9999-99-99").localeCompare(b.examDate ?? "9999-99-99");
        if (date) return date;
        return (a.startsAt ?? "99:99").localeCompare(b.startsAt ?? "99:99") || a.className.localeCompare(b.className) || a.subjectName.localeCompare(b.subjectName);
      });
  }

  private async requireExam(tenantId: string, id: string) {
    const [exam] = await this.db.select().from(exams).where(and(eq(exams.id, id), eq(exams.tenantId, tenantId))).limit(1);
    if (!exam) throw new NotFoundException("Exam not found");
    return exam;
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

  private async requireMaterial(tenantId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(studyMaterials)
      .where(and(eq(studyMaterials.id, id), eq(studyMaterials.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Study material not found");
    return row;
  }

  private lessonNames(body: Record<string, unknown>, label = "Lesson name") {
    const raw = Array.isArray(body.names) ? body.names : [body.name];
    const seen = new Set<string>();
    const names: string[] = [];
    for (const value of raw) {
      if (typeof value !== "string") continue;
      const name = value.trim();
      if (!name) continue;
      if (name.length > 120) throw new BadRequestException(`${label} must be 120 characters or less.`);
      const key = name.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      names.push(name);
    }
    return names;
  }

  private throwLessonConflict(error: unknown): never {
    const cause = (error as { cause?: { code?: string }; code?: string }).cause;
    if (cause?.code === "23505" || (error as { code?: string }).code === "23505") {
      throw new ConflictException("That lesson already exists for this class and subject.");
    }
    throw error;
  }

  private async lessonFitsClassSubject(
    tenantId: string,
    lesson: { classId: string; subjectId: string },
    classId: string,
    subjectId: string,
  ) {
    if (lesson.classId !== classId) return false;
    if (lesson.subjectId === subjectId) return true;
    const rows = await this.db
      .select({ id: subjects.id, name: subjects.name })
      .from(subjects)
      .where(and(eq(subjects.tenantId, tenantId), inArray(subjects.id, [lesson.subjectId, subjectId])));
    return rows.length === 2 && rows[0].name === rows[1].name;
  }

  private async requireLesson(tenantId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(classLessons)
      .where(and(eq(classLessons.id, id), eq(classLessons.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Lesson not found");
    return row;
  }

  private throwTopicConflict(error: unknown): never {
    const cause = (error as { cause?: { code?: string }; code?: string }).cause;
    if (cause?.code === "23505" || (error as { code?: string }).code === "23505") {
      throw new ConflictException("That topic already exists for this lesson and section.");
    }
    throw error;
  }

  private async requireTopic(tenantId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(classTopics)
      .where(and(eq(classTopics.id, id), eq(classTopics.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Topic not found");
    return row;
  }

  private topicIdList(body: Record<string, unknown>) {
    const raw = Array.isArray(body.topicIds) ? body.topicIds : [];
    const ids: string[] = [];
    const seen = new Set<string>();
    for (const value of raw) {
      if (typeof value !== "string" || !value.trim()) continue;
      const id = value.trim();
      if (seen.has(id)) continue;
      seen.add(id);
      ids.push(id);
    }
    return ids;
  }

  private async requirePlanTopics(
    tenantId: string,
    ids: string[],
    scope: { classId: string; sectionId: string; subjectId: string; lessonId: string },
  ) {
    if (!ids.length) return [];
    const rows = await this.db
      .select({ id: classTopics.id })
      .from(classTopics)
      .where(
        and(
          eq(classTopics.tenantId, tenantId),
          eq(classTopics.classId, scope.classId),
          eq(classTopics.sectionId, scope.sectionId),
          eq(classTopics.subjectId, scope.subjectId),
          eq(classTopics.lessonId, scope.lessonId),
          inArray(classTopics.id, ids),
        ),
      );
    if (rows.length !== ids.length) throw new BadRequestException("Topic is required");
    return rows;
  }

  private async requireLessonPlan(tenantId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(lessonPlans)
      .where(and(eq(lessonPlans.id, id), eq(lessonPlans.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Lesson plan not found");
    return row;
  }

  private async resetOrphanTopics(tx: { select: Database["select"]; update: Database["update"] }, tenantId: string) {
    const linked = await tx
      .select({ topicId: lessonPlanTopics.topicId })
      .from(lessonPlanTopics)
      .innerJoin(lessonPlans, eq(lessonPlans.id, lessonPlanTopics.planId))
      .where(eq(lessonPlans.tenantId, tenantId));
    const keep = linked.map((row) => row.topicId);
    const filters = [eq(classTopics.tenantId, tenantId), eq(classTopics.status, "complete")];
    if (keep.length) filters.push(notInArray(classTopics.id, keep));
    await tx
      .update(classTopics)
      .set({ status: "incomplete", completedDate: null, teacherId: null, updatedAt: new Date() })
      .where(and(...filters));
  }

  private async requireClassSection(tenantId: string, classId: string, sectionId: string) {
    await this.requireSection(tenantId, sectionId);
    const [row] = await this.db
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
    if (!row) throw new BadRequestException("That section is not assigned to this class.");
    return sectionId;
  }

  private async requireClass(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: classes.id, name: classes.name }).from(classes).where(and(eq(classes.id, id), eq(classes.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Class not found.");
    return row;
  }

  private async requireSubject(tenantId: string, id: string, classId?: string) {
    const filters = [eq(subjects.id, id), eq(subjects.tenantId, tenantId)];
    if (classId) filters.push(eq(subjects.classId, classId));
    const [row] = await this.db.select({ id: subjects.id, name: subjects.name, totalMarks: subjects.totalMarks, classId: subjects.classId }).from(subjects).where(and(...filters)).limit(1);
    if (!row) throw new NotFoundException("Subject not found.");
    return row;
  }

  private async requireEmployee(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: employees.id, name: employees.name }).from(employees).where(and(eq(employees.id, id), eq(employees.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Employee not found");
    return row;
  }

  private async requireHomework(tenantId: string, id: string) {
    const [row] = await this.db.select().from(homework).where(and(eq(homework.id, id), eq(homework.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Homework not found");
    return row;
  }

  private activeStudents(tenantId: string, classId: string) {
    return this.db
      .select({ id: students.id, name: students.name, registrationNo: students.registrationNo, fatherName: students.fatherName })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), eq(students.classId, classId), eq(students.status, "active")))
      .orderBy(asc(students.registrationNo));
  }

  private async studentByRegistration(tenantId: string, registration: string) {
    const [row] = await this.db
      .select({
        id: students.id,
        name: students.name,
        registrationNo: students.registrationNo,
        classId: students.classId,
        className: classes.name,
        gender: students.gender,
        dateOfBirth: students.dateOfBirth,
        admissionDate: students.admissionDate,
        fatherName: students.fatherName,
      })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(students.tenantId, tenantId), eq(students.registrationNo, registration.trim())))
      .limit(1);
    if (!row) throw new NotFoundException("Student not found.");
    return row;
  }

  private async letterFrame(tenantId: string, kind: "student" | "employee") {
    const [institute] = await this.db
      .select({
        name: institutes.name,
        phone: institutes.phone,
        logoUrl: institutes.logoUrl,
        website: institutes.website,
        email: institutes.email,
        targetLine: institutes.targetLine,
        dateFormat: institutes.dateFormat,
        currencySymbol: institutes.currencySymbol,
      })
      .from(institutes)
      .where(eq(institutes.tenantId, tenantId))
      .limit(1);
    const [prefs] = await this.db
      .select({
        studentRules: schoolPreferences.studentRules,
        employeeRules: schoolPreferences.employeeRules,
        portalLoginUrl: schoolPreferences.portalLoginUrl,
        androidAppUrl: schoolPreferences.androidAppUrl,
        iosAppUrl: schoolPreferences.iosAppUrl,
      })
      .from(schoolPreferences)
      .where(eq(schoolPreferences.tenantId, tenantId))
      .limit(1);
    const savedRules = (kind === "student" ? prefs?.studentRules : prefs?.employeeRules)?.trim();
    return {
      instituteName: institute?.name ?? "",
      institutePhone: institute?.phone ?? "",
      instituteLogo: institute?.logoUrl ?? null,
      instituteWebsite: institute?.website ?? "",
      instituteEmail: institute?.email ?? "",
      instituteTagline: institute?.targetLine ?? "",
      dateFormat: institute?.dateFormat || "d MMMM, yyyy",
      currencySymbol: institute?.currencySymbol || "$",
      portalLoginUrl: prefs?.portalLoginUrl?.trim() ?? "",
      androidAppUrl: prefs?.androidAppUrl?.trim() ?? "",
      iosAppUrl: prefs?.iosAppUrl?.trim() ?? "",
      rules: savedRules || (kind === "student" ? defaultAdmissionRules : defaultEmployeeRules),
    };
  }

  private async ensureJobSerial(tenantId: string, employeeId: string, actorId?: string | null) {
    const [existing] = await this.db
      .select({ serialNo: jobLetters.serialNo })
      .from(jobLetters)
      .where(and(eq(jobLetters.tenantId, tenantId), eq(jobLetters.employeeId, employeeId)))
      .limit(1);
    if (existing) {
      await this.db
        .update(jobLetters)
        .set({ lastPrintedAt: new Date(), lastPrintedBy: actorId ?? null })
        .where(and(eq(jobLetters.tenantId, tenantId), eq(jobLetters.employeeId, employeeId)));
      return existing.serialNo;
    }
    const [peak] = await this.db
      .select({ n: sql<number>`coalesce(max(${jobLetters.serialNo}), 0)` })
      .from(jobLetters)
      .where(eq(jobLetters.tenantId, tenantId));
    const serialNo = Number(peak?.n ?? 0) + 1;
    try {
      await this.db.insert(jobLetters).values({
        tenantId,
        employeeId,
        serialNo,
        lastPrintedBy: actorId ?? null,
      });
      return serialNo;
    } catch (error) {
      if (!this.unique(error)) throw error;
      const [again] = await this.db
        .select({ serialNo: jobLetters.serialNo })
        .from(jobLetters)
        .where(and(eq(jobLetters.tenantId, tenantId), eq(jobLetters.employeeId, employeeId)))
        .limit(1);
      if (!again) throw error;
      return again.serialNo;
    }
  }

  private async ensureAdmissionSerial(tenantId: string, studentId: string, actorId?: string | null) {
    const [existing] = await this.db
      .select({ serialNo: admissionLetters.serialNo })
      .from(admissionLetters)
      .where(and(eq(admissionLetters.tenantId, tenantId), eq(admissionLetters.studentId, studentId)))
      .limit(1);
    if (existing) {
      await this.db
        .update(admissionLetters)
        .set({ lastPrintedAt: new Date(), lastPrintedBy: actorId ?? null })
        .where(and(eq(admissionLetters.tenantId, tenantId), eq(admissionLetters.studentId, studentId)));
      return existing.serialNo;
    }
    const [peak] = await this.db
      .select({ n: sql<number>`coalesce(max(${admissionLetters.serialNo}), 0)` })
      .from(admissionLetters)
      .where(eq(admissionLetters.tenantId, tenantId));
    const serialNo = Number(peak?.n ?? 0) + 1;
    try {
      await this.db.insert(admissionLetters).values({
        tenantId,
        studentId,
        serialNo,
        lastPrintedBy: actorId ?? null,
      });
      return serialNo;
    } catch (error) {
      if (!this.unique(error)) throw error;
      const [again] = await this.db
        .select({ serialNo: admissionLetters.serialNo })
        .from(admissionLetters)
        .where(and(eq(admissionLetters.tenantId, tenantId), eq(admissionLetters.studentId, studentId)))
        .limit(1);
      if (!again) throw error;
      return again.serialNo;
    }
  }

  private formatDate(value: string | null | undefined, format: string) {
    if (!value) return "";
    const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
    if (!match) return value;
    const [, year, month, day] = match;
    if (format === "yyyy-MM-dd") return `${year}-${month}-${day}`;
    if (format === "dd/MM/yyyy") return `${day}/${month}/${year}`;
    const monthName = new Intl.DateTimeFormat("en-GB", { month: "long", timeZone: "UTC" }).format(
      new Date(Date.UTC(Number(year), Number(month) - 1, Number(day))),
    );
    return `${day} ${monthName}, ${year}`;
  }

  private prettyLabel(value: string | null | undefined) {
    if (!value?.trim()) return "";
    return value.replace(/_/g, " ").replace(/^\w/, (letter) => letter.toUpperCase());
  }

  private discountLabel(type: string, percent: string, amount: string) {
    if (type === "fixed") {
      const n = Number(amount);
      return Number.isFinite(n) && n > 0 ? String(amount) : "";
    }
    const n = Number(percent);
    return Number.isFinite(n) && n > 0 ? `${n}%` : "%";
  }

  private async studentPortal(tenantId: string, id: string, base: string, reveal: boolean) {
    return this.portalLogin("student", tenantId, id, base, reveal);
  }

  private async employeePortal(tenantId: string, id: string, base: string, reveal: boolean) {
    return this.portalLogin("employee", tenantId, id, base, reveal);
  }

  private async portalLogin(kind: "student" | "employee", tenantId: string, id: string, base: string, reveal: boolean) {
    const table = kind === "student" ? students : employees;
    const [current] = await this.db
      .select({ username: table.portalUsername })
      .from(table)
      .where(and(eq(table.id, id), eq(table.tenantId, tenantId)))
      .limit(1);
    if (current?.username || !reveal) {
      const username = current?.username ?? null;
      const qrText = username ? `nepatronix:portal:${username}` : "";
      return {
        username,
        password: null as string | null,
        passwordNote: username ? "This password was shown once and is not printed again." : "Open the letter to create the portal login.",
        qrText,
        qrDataUrl: qrText ? await QRCode.toDataURL(qrText, { margin: 1, width: 160 }) : null,
      };
    }
    const password = this.oneTimePassword();
    const username = await this.claimPortal(kind, tenantId, id, base, password);
    const created = username.created;
    const qrText = `nepatronix:portal:${username.username}`;
    return {
      username: username.username,
      password: created ? password : null,
      passwordNote: created ? "This password is shown once. A reprinted letter does not include it." : "This password was shown once and is not printed again.",
      qrText,
      qrDataUrl: await QRCode.toDataURL(qrText, { margin: 1, width: 160 }),
    };
  }

  private async claimPortal(kind: "student" | "employee", tenantId: string, id: string, base: string, password: string) {
    const table = kind === "student" ? students : employees;
    let username = base.slice(0, 24);
    for (let attempt = 0; attempt < 5; attempt++) {
      try {
        const [row] = await this.db
          .update(table)
          .set({ portalUsername: username, portalPasswordHash: hashPassword(password) })
          .where(and(eq(table.id, id), eq(table.tenantId, tenantId), isNull(table.portalUsername)))
          .returning({ username: table.portalUsername });
        if (!row?.username) {
          const [existing] = await this.db.select({ username: table.portalUsername }).from(table).where(eq(table.id, id)).limit(1);
          return { username: existing?.username ?? username, created: false };
        }
        return { username: row.username, created: true };
      } catch (error) {
        if (!this.unique(error)) throw error;
        username = `${base.slice(0, 18)}${randomBytes(2).toString("hex")}`;
      }
    }
    throw new BadRequestException("Could not create a portal username");
  }

  private oneTimePassword() {
    const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";
    return [...randomBytes(12)].map((byte) => alphabet[byte % alphabet.length]).join("");
  }

  private templateValues(body: Record<string, unknown>) {
    const templateBody = required(body.body, "Template text");
    if (!templateBody.includes("{name}")) throw new BadRequestException("The template text must include {name}");
    return {
      name: certificateTitle(body.name),
      body: templateBody,
      conduct: conductGrade(body.conduct),
      duesNote: duesNote(body.duesNote),
    };
  }

  private renderCertificate(body: string, values: Record<string, string>) {
    let text = body;
    for (const [key, value] of Object.entries(values)) text = text.replaceAll(`{${key}}`, value);
    return text
      .replace(/, child of (?=,| is)/g, "")
      .replace(/, admission number (?=,| is)/g, "")
      .replace(/, class (?=,| is)/g, "")
      .replace(/, born (?=,| is)/g, "")
      .replace(/, admitted (?=,| is)/g, "")
      .replace(/ +/g, " ")
      .replace(/ ,/g, ",")
      .trim();
  }

  private unique(error: unknown) {
    const cause = (error as { cause?: { code?: string } }).cause;
    return cause?.code === "23505" || (error as { code?: string }).code === "23505";
  }

  private async studentById(tenantId: string, id: string) {
    const [row] = await this.db
      .select({
        id: students.id,
        name: students.name,
        registrationNo: students.registrationNo,
        classId: students.classId,
        className: classes.name,
        status: students.status,
        photoUrl: students.photoUrl,
        gender: students.gender,
        dateOfBirth: students.dateOfBirth,
        admissionDate: students.admissionDate,
        birthId: students.birthId,
        religion: students.religion,
        discountType: students.discountType,
        discountPercent: students.discountPercent,
        discountAmount: students.discountAmount,
        address: students.address,
        identificationMark: students.identificationMark,
        bloodGroup: students.bloodGroup,
        disease: students.disease,
        caste: students.caste,
        orphan: students.orphan,
        osc: students.osc,
        previousSchool: students.previousSchool,
        previousId: students.previousId,
        note: students.note,
        siblings: students.siblings,
        familyName: families.name,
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
      .leftJoin(families, eq(families.id, students.familyId))
      .where(and(eq(students.tenantId, tenantId), eq(students.id, id)))
      .limit(1);
    if (!row) throw new NotFoundException("Student not found.");
    return row;
  }

  listCourseCategories(tenantId: string) {
    const parents = alias(lmsCourseCategories, "parent_categories");
    return this.db
      .select({
        id: lmsCourseCategories.id,
        name: lmsCourseCategories.name,
        description: lmsCourseCategories.description,
        parentId: lmsCourseCategories.parentId,
        parentName: parents.name,
        position: lmsCourseCategories.position,
        status: lmsCourseCategories.status,
        icon: lmsCourseCategories.icon,
        thumbnail: lmsCourseCategories.thumbnail,
      })
      .from(lmsCourseCategories)
      .leftJoin(parents, eq(parents.id, lmsCourseCategories.parentId))
      .where(eq(lmsCourseCategories.tenantId, tenantId))
      .orderBy(asc(lmsCourseCategories.position), asc(lmsCourseCategories.name));
  }

  async createCourseCategory(tenantId: string, body: Record<string, unknown>) {
    const payload = await this.categoryPayload(tenantId, body);
    const existing = await this.listCourseCategories(tenantId);
    if (existing.some((row) => row.name.toLowerCase() === payload.name.toLowerCase())) {
      throw new BadRequestException("A category with this name already exists.");
    }
    const [row] = await this.db.insert(lmsCourseCategories).values({ tenantId, ...payload }).returning({ id: lmsCourseCategories.id });
    return (await this.listCourseCategories(tenantId)).find((item) => item.id === row.id);
  }

  async updateCourseCategory(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireCourseCategory(tenantId, id);
    const payload = await this.categoryPayload(tenantId, body, id);
    const existing = await this.listCourseCategories(tenantId);
    if (existing.some((row) => row.id !== id && row.name.toLowerCase() === payload.name.toLowerCase())) {
      throw new BadRequestException("A category with this name already exists.");
    }
    await this.db
      .update(lmsCourseCategories)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(lmsCourseCategories.id, id), eq(lmsCourseCategories.tenantId, tenantId)));
    return (await this.listCourseCategories(tenantId)).find((item) => item.id === id);
  }

  async setCourseCategoryStatus(tenantId: string, id: string, status: string) {
    await this.requireCourseCategory(tenantId, id);
    const next = status === "inactive" ? "inactive" : "active";
    await this.db
      .update(lmsCourseCategories)
      .set({ status: next, updatedAt: new Date() })
      .where(and(eq(lmsCourseCategories.id, id), eq(lmsCourseCategories.tenantId, tenantId)));
    return (await this.listCourseCategories(tenantId)).find((item) => item.id === id);
  }

  async listCourseLevels(tenantId: string) {
    const rows = await this.db
      .select({
        id: lmsCourseLevels.id,
        name: lmsCourseLevels.name,
        status: lmsCourseLevels.status,
      })
      .from(lmsCourseLevels)
      .where(eq(lmsCourseLevels.tenantId, tenantId))
      .orderBy(asc(lmsCourseLevels.name));
    if (rows.length) return rows;
    const seeds = ["Advance", "Beginner", "Intermediate", "Phd", "Pro"];
    await this.db.insert(lmsCourseLevels).values(seeds.map((name) => ({ tenantId, name, status: "active" })));
    return this.db
      .select({
        id: lmsCourseLevels.id,
        name: lmsCourseLevels.name,
        status: lmsCourseLevels.status,
      })
      .from(lmsCourseLevels)
      .where(eq(lmsCourseLevels.tenantId, tenantId))
      .orderBy(asc(lmsCourseLevels.name));
  }

  async createCourseLevel(tenantId: string, body: Record<string, unknown>) {
    const name = required(body.name, "Level Title");
    const existing = await this.listCourseLevels(tenantId);
    if (existing.some((row) => row.name.toLowerCase() === name.toLowerCase())) {
      throw new BadRequestException("A level with this title already exists.");
    }
    const [row] = await this.db.insert(lmsCourseLevels).values({ tenantId, name, status: "active" }).returning({ id: lmsCourseLevels.id });
    return (await this.listCourseLevels(tenantId)).find((item) => item.id === row.id);
  }

  async updateCourseLevel(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireCourseLevel(tenantId, id);
    const name = required(body.name, "Level Title");
    const clash = await this.listCourseLevels(tenantId);
    if (clash.some((row) => row.id !== id && row.name.toLowerCase() === name.toLowerCase())) {
      throw new BadRequestException("A level with this title already exists.");
    }
    await this.db
      .update(lmsCourseLevels)
      .set({ name, updatedAt: new Date() })
      .where(and(eq(lmsCourseLevels.id, id), eq(lmsCourseLevels.tenantId, tenantId)));
    return (await this.listCourseLevels(tenantId)).find((item) => item.id === id);
  }

  async setCourseLevelStatus(tenantId: string, id: string, status: string) {
    await this.requireCourseLevel(tenantId, id);
    const next = status === "inactive" ? "inactive" : "active";
    await this.db
      .update(lmsCourseLevels)
      .set({ status: next, updatedAt: new Date() })
      .where(and(eq(lmsCourseLevels.id, id), eq(lmsCourseLevels.tenantId, tenantId)));
    return (await this.listCourseLevels(tenantId)).find((item) => item.id === id);
  }

  async getVimeoSettings(tenantId: string) {
    const [row] = await this.db.select().from(lmsVimeoSettings).where(eq(lmsVimeoSettings.tenantId, tenantId)).limit(1);
    return (
      row ?? {
        tenantId,
        sameApiForAll: true,
        clientId: "",
        clientSecret: "",
        accessToken: "",
        uploadType: "direct",
      }
    );
  }

  async saveVimeoSettings(tenantId: string, body: Record<string, unknown>) {
    const clientId = optionalText(body.clientId);
    const clientSecret = optionalText(body.clientSecret);
    const accessToken = optionalText(body.accessToken);
    if (!clientId) throw new BadRequestException("Vimeo Client is required.");
    if (!clientSecret) throw new BadRequestException("Vimeo Secret is required.");
    if (!accessToken) throw new BadRequestException("Vimeo Access is required.");
    const uploadType = (optionalText(body.uploadType) ?? "direct").toLowerCase();
    if (!["direct", "form"].includes(uploadType)) throw new BadRequestException("Pick a video upload type.");
    const values = {
      sameApiForAll: body.sameApiForAll !== false && body.sameApiForAll !== "false" && body.sameApiForAll !== "no",
      clientId,
      clientSecret,
      accessToken,
      uploadType,
      updatedAt: new Date(),
    };
    const [existing] = await this.db.select({ tenantId: lmsVimeoSettings.tenantId }).from(lmsVimeoSettings).where(eq(lmsVimeoSettings.tenantId, tenantId)).limit(1);
    if (existing) {
      await this.db.update(lmsVimeoSettings).set(values).where(eq(lmsVimeoSettings.tenantId, tenantId));
    } else {
      await this.db.insert(lmsVimeoSettings).values({ tenantId, ...values });
    }
    return this.getVimeoSettings(tenantId);
  }

  async getLmsSettings(tenantId: string) {
    const [row] = await this.db.select().from(lmsSettings).where(eq(lmsSettings.tenantId, tenantId)).limit(1);
    if (row) return row;
    const defaults = defaultLmsSettings(tenantId);
    try {
      await this.db.insert(lmsSettings).values(defaults);
    } catch {
      const [again] = await this.db.select().from(lmsSettings).where(eq(lmsSettings.tenantId, tenantId)).limit(1);
      if (again) return again;
    }
    return defaults;
  }

  async saveLmsSettings(tenantId: string, body: Record<string, unknown>) {
    const adminCommission = numberValue(body.adminCommission ?? 30, "Admin Commission");
    const teacherCommission = numberValue(body.teacherCommission ?? 70, "Teacher Commission");
    if (adminCommission < 0 || teacherCommission < 0) throw new BadRequestException("Commission cannot be negative.");
    if (Math.round(adminCommission * 100) + Math.round(teacherCommission * 100) !== 10000) {
      throw new BadRequestException("Admin and teacher commission must add up to 100%.");
    }
    const payLaterDueDay = Math.round(numberValue(body.payLaterDueDay ?? 10, "Pay Later Due Day"));
    if (payLaterDueDay < 0) throw new BadRequestException("Pay later due day cannot be negative.");
    const values = {
      adminCommission: adminCommission.toFixed(2),
      teacherCommission: teacherCommission.toFixed(2),
      showReview: parseFlag(body.showReview, false),
      showInstructorReview: parseFlag(body.showInstructorReview, true),
      showQa: parseFlag(body.showQa, true),
      lmsCheckout: parseFlag(body.lmsCheckout, true),
      payLater: parseFlag(body.payLater, false),
      payLaterDueDay,
      payLaterMessage: optionalText(body.payLaterMessage) ?? "Hello Your Payment Will Be Adds Into Fees",
      hosts: parseHosts(body.hosts),
      showInstructorEnrolled: parseFlag(body.showInstructorEnrolled, true),
      autoApproveCourse: parseFlag(body.autoApproveCourse, false),
      showInstructorCourses: parseFlag(body.showInstructorCourses, true),
      lessonCompleteManually: parseFlag(body.lessonCompleteManually, false),
      videoSeekBar: parseFlag(body.videoSeekBar, false),
      youtubeDefaultPlayer: parseFlag(body.youtubeDefaultPlayer, false),
      updatedAt: new Date(),
    };
    const [existing] = await this.db.select({ tenantId: lmsSettings.tenantId }).from(lmsSettings).where(eq(lmsSettings.tenantId, tenantId)).limit(1);
    if (existing) await this.db.update(lmsSettings).set(values).where(eq(lmsSettings.tenantId, tenantId));
    else await this.db.insert(lmsSettings).values({ tenantId, ...values });
    return this.getLmsSettings(tenantId);
  }

  async deleteCourseLevel(tenantId: string, id: string) {
    await this.requireCourseLevel(tenantId, id);
    await this.db.delete(lmsCourseLevels).where(and(eq(lmsCourseLevels.id, id), eq(lmsCourseLevels.tenantId, tenantId)));
    return { ok: true };
  }

  async deleteCourseCategory(tenantId: string, id: string) {
    await this.requireCourseCategory(tenantId, id);
    await this.db
      .update(lmsCourseCategories)
      .set({ parentId: null })
      .where(and(eq(lmsCourseCategories.tenantId, tenantId), eq(lmsCourseCategories.parentId, id)));
    try {
      await this.db.delete(lmsCourseCategories).where(and(eq(lmsCourseCategories.id, id), eq(lmsCourseCategories.tenantId, tenantId)));
    } catch (error) {
      const cause = (error as { cause?: { code?: string } }).cause;
      if (cause?.code === "23503" || (error as { code?: string }).code === "23503") {
        throw new BadRequestException("This category is used by a course and cannot be deleted.");
      }
      throw error;
    }
    return { ok: true };
  }

  listCourseSubcategories(tenantId: string, categoryId?: string) {
    const filters = [eq(lmsCourseSubcategories.tenantId, tenantId)];
    if (categoryId) filters.push(eq(lmsCourseSubcategories.categoryId, categoryId));
    return this.db
      .select({
        id: lmsCourseSubcategories.id,
        categoryId: lmsCourseSubcategories.categoryId,
        name: lmsCourseSubcategories.name,
      })
      .from(lmsCourseSubcategories)
      .where(and(...filters))
      .orderBy(asc(lmsCourseSubcategories.name));
  }

  async createCourseSubcategory(tenantId: string, body: Record<string, unknown>) {
    const categoryId = required(body.categoryId, "Category");
    await this.requireCourseCategory(tenantId, categoryId);
    const name = required(body.name, "SubCategory");
    const rows = await this.listCourseSubcategories(tenantId, categoryId);
    if (rows.some((row) => row.name.toLowerCase() === name.toLowerCase())) {
      throw new BadRequestException("A subcategory with this name already exists.");
    }
    const [row] = await this.db.insert(lmsCourseSubcategories).values({ tenantId, categoryId, name }).returning({ id: lmsCourseSubcategories.id });
    return (await this.listCourseSubcategories(tenantId, categoryId)).find((item) => item.id === row.id);
  }

  listCourses(tenantId: string) {
    return this.db
      .select({
        id: lmsCourses.id,
        title: lmsCourses.title,
        categoryId: lmsCourses.categoryId,
        categoryName: lmsCourseCategories.name,
        subcategoryId: lmsCourseSubcategories.id,
        subcategoryName: lmsCourseSubcategories.name,
        classId: lmsCourses.classId,
        className: classes.name,
        sectionId: lmsCourses.sectionId,
        sectionName: academicSections.name,
        price: lmsCourses.price,
        isFree: lmsCourses.isFree,
        published: lmsCourses.published,
        chapterCount: lmsCourses.chapterCount,
        lessonCount: lmsCourses.lessonCount,
        instructorId: lmsCourses.instructorId,
        instructorName: employees.name,
        createdByName: lmsCourses.createdByName,
        createdAt: lmsCourses.createdAt,
      })
      .from(lmsCourses)
      .innerJoin(lmsCourseCategories, eq(lmsCourseCategories.id, lmsCourses.categoryId))
      .leftJoin(lmsCourseSubcategories, eq(lmsCourseSubcategories.id, lmsCourses.subcategoryId))
      .leftJoin(classes, eq(classes.id, lmsCourses.classId))
      .leftJoin(academicSections, eq(academicSections.id, lmsCourses.sectionId))
      .leftJoin(employees, eq(employees.id, lmsCourses.instructorId))
      .where(eq(lmsCourses.tenantId, tenantId))
      .orderBy(desc(lmsCourses.createdAt));
  }

  async getCourse(tenantId: string, id: string) {
    const assistants = alias(employees, "assistant_teachers");
    const [row] = await this.db
      .select({
        id: lmsCourses.id,
        title: lmsCourses.title,
        categoryId: lmsCourses.categoryId,
        categoryName: lmsCourseCategories.name,
        subcategoryId: lmsCourses.subcategoryId,
        subcategoryName: lmsCourseSubcategories.name,
        classId: lmsCourses.classId,
        className: classes.name,
        sectionId: lmsCourses.sectionId,
        sectionName: academicSections.name,
        subjectId: lmsCourses.subjectId,
        subjectName: subjects.name,
        dripContent: lmsCourses.dripContent,
        instructorId: lmsCourses.instructorId,
        instructorName: employees.name,
        assistantTeacherId: lmsCourses.assistantTeacherId,
        assistantTeacherName: assistants.name,
        prerequisites: lmsCourses.prerequisites,
        overview: lmsCourses.overview,
        description: lmsCourses.description,
        modeOfDelivery: lmsCourses.modeOfDelivery,
        level: lmsCourses.level,
        completeSequence: lmsCourses.completeSequence,
        viewScope: lmsCourses.viewScope,
        durationMinutes: lmsCourses.durationMinutes,
        certificateTemplateId: lmsCourses.certificateTemplateId,
        previewImage: lmsCourses.previewImage,
        isFree: lmsCourses.isFree,
        price: lmsCourses.price,
        discountPrice: lmsCourses.discountPrice,
        relatedCourseId: lmsCourses.relatedCourseId,
        metaKeywords: lmsCourses.metaKeywords,
        metaDescription: lmsCourses.metaDescription,
        published: lmsCourses.published,
        chapterCount: lmsCourses.chapterCount,
        lessonCount: lmsCourses.lessonCount,
        createdByName: lmsCourses.createdByName,
        createdAt: lmsCourses.createdAt,
      })
      .from(lmsCourses)
      .innerJoin(lmsCourseCategories, eq(lmsCourseCategories.id, lmsCourses.categoryId))
      .leftJoin(lmsCourseSubcategories, eq(lmsCourseSubcategories.id, lmsCourses.subcategoryId))
      .leftJoin(classes, eq(classes.id, lmsCourses.classId))
      .leftJoin(academicSections, eq(academicSections.id, lmsCourses.sectionId))
      .leftJoin(subjects, eq(subjects.id, lmsCourses.subjectId))
      .leftJoin(employees, eq(employees.id, lmsCourses.instructorId))
      .leftJoin(assistants, eq(assistants.id, lmsCourses.assistantTeacherId))
      .where(and(eq(lmsCourses.id, id), eq(lmsCourses.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Course not found");
    return row;
  }

  async createCourse(tenantId: string, user: { id: string; name: string }, body: Record<string, unknown>) {
    const payload = await this.coursePayload(tenantId, body);
    const settings = await this.getLmsSettings(tenantId);
    const published = this.publishedFlag(body.published, settings.autoApproveCourse);
    const [row] = await this.db
      .insert(lmsCourses)
      .values({ tenantId, createdById: user.id, createdByName: user.name, published, ...payload })
      .returning({ id: lmsCourses.id });
    return (await this.listCourses(tenantId)).find((item) => item.id === row.id);
  }

  async updateCourse(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireCourse(tenantId, id);
    const payload = await this.coursePayload(tenantId, body);
    const published =
      body.published === true || body.published === "true" ? true : body.published === false || body.published === "false" ? false : undefined;
    await this.db
      .update(lmsCourses)
      .set({ ...payload, ...(published === undefined ? {} : { published }), updatedAt: new Date() })
      .where(and(eq(lmsCourses.id, id), eq(lmsCourses.tenantId, tenantId)));
    return (await this.listCourses(tenantId)).find((item) => item.id === id);
  }

  async setCoursePublished(tenantId: string, id: string, published: boolean) {
    await this.requireCourse(tenantId, id);
    await this.db
      .update(lmsCourses)
      .set({ published, updatedAt: new Date() })
      .where(and(eq(lmsCourses.id, id), eq(lmsCourses.tenantId, tenantId)));
    return (await this.listCourses(tenantId)).find((item) => item.id === id);
  }

  async deleteCourse(tenantId: string, id: string) {
    await this.requireCourse(tenantId, id);
    await this.db.delete(lmsCourses).where(and(eq(lmsCourses.id, id), eq(lmsCourses.tenantId, tenantId)));
    return { ok: true };
  }

  async listEnrolls(tenantId: string) {
    return this.db
      .select({
        id: lmsCourseEnrolls.id,
        courseId: lmsCourseEnrolls.courseId,
        courseTitle: lmsCourses.title,
        studentId: lmsCourseEnrolls.studentId,
        studentName: students.name,
        instructorId: lmsCourseEnrolls.instructorId,
        instructorName: employees.name,
        classId: lmsCourseEnrolls.classId,
        className: classes.name,
        sectionId: lmsCourseEnrolls.sectionId,
        sectionName: academicSections.name,
        paidAmount: lmsCourseEnrolls.paidAmount,
        details: lmsCourseEnrolls.details,
        paymentMethod: lmsCourseEnrolls.paymentMethod,
        purchaseDate: lmsCourseEnrolls.purchaseDate,
        isFree: lmsCourseEnrolls.isFree,
        status: lmsCourseEnrolls.status,
        dueDate: lmsCourseEnrolls.dueDate,
        createdAt: lmsCourseEnrolls.createdAt,
      })
      .from(lmsCourseEnrolls)
      .innerJoin(lmsCourses, eq(lmsCourses.id, lmsCourseEnrolls.courseId))
      .innerJoin(students, eq(students.id, lmsCourseEnrolls.studentId))
      .leftJoin(employees, eq(employees.id, lmsCourseEnrolls.instructorId))
      .leftJoin(classes, eq(classes.id, lmsCourseEnrolls.classId))
      .leftJoin(academicSections, eq(academicSections.id, lmsCourseEnrolls.sectionId))
      .where(eq(lmsCourseEnrolls.tenantId, tenantId))
      .orderBy(desc(lmsCourseEnrolls.purchaseDate));
  }

  async createEnroll(tenantId: string, body: Record<string, unknown>) {
    const payload = await this.enrollPayload(tenantId, body);
    try {
      const [row] = await this.db.insert(lmsCourseEnrolls).values({ tenantId, ...payload }).returning({ id: lmsCourseEnrolls.id });
      await this.syncPurchaseFromEnroll(tenantId, row.id, payload);
      await this.syncInvoiceFromEnroll(tenantId, row.id, payload);
      return (await this.listEnrolls(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (this.unique(error)) throw new ConflictException("This student is already enrolled in that course.");
      throw error;
    }
  }

  async updateEnroll(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireEnroll(tenantId, id);
    const payload = await this.enrollPayload(tenantId, body);
    try {
      await this.db
        .update(lmsCourseEnrolls)
        .set({ ...payload, updatedAt: new Date() })
        .where(and(eq(lmsCourseEnrolls.id, id), eq(lmsCourseEnrolls.tenantId, tenantId)));
      await this.syncPurchaseFromEnroll(tenantId, id, payload);
      await this.syncInvoiceFromEnroll(tenantId, id, payload);
    } catch (error) {
      if (this.unique(error)) throw new ConflictException("This student is already enrolled in that course.");
      throw error;
    }
    return (await this.listEnrolls(tenantId)).find((item) => item.id === id);
  }

  async listPurchases(tenantId: string) {
    return this.db
      .select({
        id: lmsPurchaseLogs.id,
        enrollId: lmsPurchaseLogs.enrollId,
        studentId: lmsPurchaseLogs.studentId,
        studentName: students.name,
        classId: lmsPurchaseLogs.classId,
        className: classes.name,
        sectionId: lmsPurchaseLogs.sectionId,
        sectionName: academicSections.name,
        paymentDate: lmsPurchaseLogs.paymentDate,
        amount: lmsPurchaseLogs.amount,
        note: lmsPurchaseLogs.note,
        fileName: lmsPurchaseLogs.fileName,
        fileData: lmsPurchaseLogs.fileData,
        status: lmsPurchaseLogs.status,
        createdAt: lmsPurchaseLogs.createdAt,
      })
      .from(lmsPurchaseLogs)
      .innerJoin(students, eq(students.id, lmsPurchaseLogs.studentId))
      .leftJoin(classes, eq(classes.id, lmsPurchaseLogs.classId))
      .leftJoin(academicSections, eq(academicSections.id, lmsPurchaseLogs.sectionId))
      .where(eq(lmsPurchaseLogs.tenantId, tenantId))
      .orderBy(desc(lmsPurchaseLogs.paymentDate));
  }

  async createPurchase(tenantId: string, body: Record<string, unknown>) {
    const payload = await this.purchasePayload(tenantId, body);
    const [row] = await this.db.insert(lmsPurchaseLogs).values({ tenantId, ...payload }).returning({ id: lmsPurchaseLogs.id });
    return (await this.listPurchases(tenantId)).find((item) => item.id === row.id);
  }

  async updatePurchase(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requirePurchase(tenantId, id);
    const payload = await this.purchasePayload(tenantId, body);
    await this.db
      .update(lmsPurchaseLogs)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(lmsPurchaseLogs.id, id), eq(lmsPurchaseLogs.tenantId, tenantId)));
    return (await this.listPurchases(tenantId)).find((item) => item.id === id);
  }

  async deletePurchase(tenantId: string, id: string) {
    await this.requirePurchase(tenantId, id);
    await this.db.delete(lmsPurchaseLogs).where(and(eq(lmsPurchaseLogs.id, id), eq(lmsPurchaseLogs.tenantId, tenantId)));
    return { ok: true };
  }

  async listFeeInvoices(tenantId: string) {
    const rows = await this.db
      .select({
        id: lmsFeeInvoices.id,
        studentId: lmsFeeInvoices.studentId,
        studentName: students.name,
        courseId: lmsFeeInvoices.courseId,
        courseTitle: lmsCourses.title,
        amount: lmsFeeInvoices.amount,
        waiver: lmsFeeInvoices.waiver,
        fine: lmsFeeInvoices.fine,
        paid: lmsFeeInvoices.paid,
        adminShare: lmsFeeInvoices.adminShare,
        teacherShare: lmsFeeInvoices.teacherShare,
        status: lmsFeeInvoices.status,
        invoiceDate: lmsFeeInvoices.invoiceDate,
      })
      .from(lmsFeeInvoices)
      .innerJoin(students, eq(students.id, lmsFeeInvoices.studentId))
      .leftJoin(lmsCourses, eq(lmsCourses.id, lmsFeeInvoices.courseId))
      .where(eq(lmsFeeInvoices.tenantId, tenantId))
      .orderBy(desc(lmsFeeInvoices.invoiceDate));
    return rows.map((row) => {
      const amount = Number(row.amount);
      const waiver = Number(row.waiver);
      const fine = Number(row.fine);
      const paid = Number(row.paid);
      const balance = Math.round((amount - waiver + fine - paid) * 100) / 100;
      return { ...row, balance: balance.toFixed(2) };
    });
  }

  async createFeeInvoice(tenantId: string, body: Record<string, unknown>) {
    const payload = await this.feeInvoicePayload(tenantId, body);
    const [row] = await this.db.insert(lmsFeeInvoices).values({ tenantId, ...payload }).returning({ id: lmsFeeInvoices.id });
    return (await this.listFeeInvoices(tenantId)).find((item) => item.id === row.id);
  }

  async updateFeeInvoice(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireFeeInvoice(tenantId, id);
    const payload = await this.feeInvoicePayload(tenantId, body);
    await this.db
      .update(lmsFeeInvoices)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(lmsFeeInvoices.id, id), eq(lmsFeeInvoices.tenantId, tenantId)));
    return (await this.listFeeInvoices(tenantId)).find((item) => item.id === id);
  }

  async collectFeeInvoice(tenantId: string, id: string, body: Record<string, unknown>) {
    const [row] = await this.db
      .select()
      .from(lmsFeeInvoices)
      .where(and(eq(lmsFeeInvoices.id, id), eq(lmsFeeInvoices.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Invoice not found");
    if (row.status === "cancelled") throw new BadRequestException("This invoice is cancelled.");
    const extra = numberValue(body.paid, "Paid");
    if (extra <= 0) throw new BadRequestException("Enter an amount to collect.");
    const paid = Number(row.paid) + extra;
    const status = this.invoiceStatus(Number(row.amount), Number(row.waiver), Number(row.fine), paid);
    await this.db
      .update(lmsFeeInvoices)
      .set({ paid: paid.toFixed(2), status, updatedAt: new Date() })
      .where(eq(lmsFeeInvoices.id, id));
    return (await this.listFeeInvoices(tenantId)).find((item) => item.id === id);
  }

  async deleteFeeInvoice(tenantId: string, id: string) {
    await this.requireFeeInvoice(tenantId, id);
    await this.db.delete(lmsFeeInvoices).where(and(eq(lmsFeeInvoices.id, id), eq(lmsFeeInvoices.tenantId, tenantId)));
    return { ok: true };
  }

  async deleteEnroll(tenantId: string, id: string) {
    await this.requireEnroll(tenantId, id);
    await this.db.delete(lmsCourseEnrolls).where(and(eq(lmsCourseEnrolls.id, id), eq(lmsCourseEnrolls.tenantId, tenantId)));
    return { ok: true };
  }

  private async enrollPayload(tenantId: string, body: Record<string, unknown>) {
    const settings = await this.getLmsSettings(tenantId);
    const courseId = required(body.courseId, "Course");
    await this.requireCourse(tenantId, courseId);
    const studentId = required(body.studentId, "Student");
    const [student] = await this.db
      .select({ id: students.id, classId: students.classId, sectionId: students.sectionId })
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
      .limit(1);
    if (!student) throw new BadRequestException("Student was not found.");
    const instructorId = optionalText(body.instructorId);
    if (instructorId) await this.requireEmployee(tenantId, instructorId);
    const classId = optionalText(body.classId) ?? student.classId;
    const sectionId = optionalText(body.sectionId) ?? student.sectionId;
    let isFree = body.isFree === true || body.isFree === "true" || !settings.lmsCheckout;
    const paymentMethod = (optionalText(body.paymentMethod) ?? "cash").toLowerCase();
    if (!["cash", "bank", "online", "cheque"].includes(paymentMethod)) throw new BadRequestException("Pick a payment method.");
    let status = (optionalText(body.status) ?? "approved").toLowerCase();
    if (!["approved", "pending", "cancelled"].includes(status)) throw new BadRequestException("Pick a status.");
    const purchaseRaw = optionalText(body.purchaseDate);
    const purchaseDate = purchaseRaw ? new Date(purchaseRaw) : new Date();
    if (Number.isNaN(purchaseDate.getTime())) throw new BadRequestException("Purchase date is not valid.");
    const paidAmount = isFree ? 0 : numberValue(body.paidAmount ?? 0, "Paid Amount");
    if (!isFree && paidAmount <= 0 && !settings.payLater) {
      throw new BadRequestException("Paid amount is required unless Pay Later is enabled.");
    }
    let details = optionalText(body.details);
    let dueDate: Date | null = null;
    if (!isFree && paidAmount <= 0 && settings.payLater) {
      status = status === "cancelled" ? status : "pending";
      details = details ?? settings.payLaterMessage;
      dueDate = new Date(purchaseDate);
      dueDate.setDate(dueDate.getDate() + settings.payLaterDueDay);
    }
    return {
      courseId,
      studentId,
      instructorId,
      classId,
      sectionId,
      paidAmount: paidAmount.toFixed(2),
      details,
      paymentMethod,
      purchaseDate,
      isFree,
      status,
      dueDate,
    };
  }

  private invoiceStatus(amount: number, waiver: number, fine: number, paid: number) {
    const balance = amount - waiver + fine - paid;
    if (balance <= 0.009) return "paid";
    if (paid > 0) return "partial";
    return "unpaid";
  }

  private async syncInvoiceFromEnroll(
    tenantId: string,
    enrollId: string,
    payload: {
      courseId: string;
      studentId: string | null;
      paidAmount: string;
      isFree: boolean;
      purchaseDate: Date;
      status: string;
    },
  ) {
    if (!payload.studentId) return;
    const [course] = await this.db
      .select({ price: lmsCourses.price, discountPrice: lmsCourses.discountPrice, isFree: lmsCourses.isFree })
      .from(lmsCourses)
      .where(and(eq(lmsCourses.id, payload.courseId), eq(lmsCourses.tenantId, tenantId)))
      .limit(1);
    const amount = Number(course?.price ?? payload.paidAmount);
    const discount = Number(course?.discountPrice ?? 0);
    const waiver = payload.isFree || course?.isFree ? amount : discount > 0 && discount < amount ? amount - discount : 0;
    const paid = Number(payload.paidAmount);
    const settings = await this.getLmsSettings(tenantId);
    const shares = commissionShares(amount - waiver, Number(settings.adminCommission), Number(settings.teacherCommission));
    const values = {
      studentId: payload.studentId,
      courseId: payload.courseId,
      amount: amount.toFixed(2),
      waiver: waiver.toFixed(2),
      paid: paid.toFixed(2),
      adminShare: shares.adminShare.toFixed(2),
      teacherShare: shares.teacherShare.toFixed(2),
      status: payload.status === "cancelled" ? "cancelled" : this.invoiceStatus(amount, waiver, 0, paid),
      invoiceDate: payload.purchaseDate,
      updatedAt: new Date(),
    };
    const [existing] = await this.db
      .select({ id: lmsFeeInvoices.id, fine: lmsFeeInvoices.fine })
      .from(lmsFeeInvoices)
      .where(and(eq(lmsFeeInvoices.tenantId, tenantId), eq(lmsFeeInvoices.enrollId, enrollId)))
      .limit(1);
    if (existing) {
      await this.db
        .update(lmsFeeInvoices)
        .set({ ...values, status: payload.status === "cancelled" ? "cancelled" : this.invoiceStatus(amount, waiver, Number(existing.fine), paid) })
        .where(eq(lmsFeeInvoices.id, existing.id));
      return;
    }
    await this.db.insert(lmsFeeInvoices).values({ tenantId, enrollId, fine: "0.00", ...values });
  }

  private async feeInvoicePayload(tenantId: string, body: Record<string, unknown>) {
    const studentId = required(body.studentId, "Student");
    const [student] = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
      .limit(1);
    if (!student) throw new BadRequestException("Student was not found.");
    const courseId = optionalText(body.courseId);
    if (courseId) await this.requireCourse(tenantId, courseId);
    const amount = numberValue(body.amount ?? 0, "Amount");
    const waiver = numberValue(body.waiver ?? 0, "Waiver");
    const fine = numberValue(body.fine ?? 0, "Fine");
    const paid = numberValue(body.paid ?? 0, "Paid");
    const dateRaw = optionalText(body.invoiceDate);
    const invoiceDate = dateRaw ? new Date(dateRaw) : new Date();
    if (Number.isNaN(invoiceDate.getTime())) throw new BadRequestException("Date is not valid.");
    const cancelled = (optionalText(body.status) ?? "").toLowerCase() === "cancelled";
    const settings = await this.getLmsSettings(tenantId);
    const shares = commissionShares(amount - waiver + fine, Number(settings.adminCommission), Number(settings.teacherCommission));
    return {
      studentId,
      courseId,
      amount: amount.toFixed(2),
      waiver: waiver.toFixed(2),
      fine: fine.toFixed(2),
      paid: paid.toFixed(2),
      adminShare: shares.adminShare.toFixed(2),
      teacherShare: shares.teacherShare.toFixed(2),
      status: cancelled ? "cancelled" : this.invoiceStatus(amount, waiver, fine, paid),
      invoiceDate,
    };
  }

  private async requireFeeInvoice(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: lmsFeeInvoices.id })
      .from(lmsFeeInvoices)
      .where(and(eq(lmsFeeInvoices.id, id), eq(lmsFeeInvoices.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Invoice not found");
  }

  private async syncPurchaseFromEnroll(
    tenantId: string,
    enrollId: string,
    payload: {
      studentId: string | null;
      classId: string | null;
      sectionId: string | null;
      paidAmount: string;
      details: string | null;
      purchaseDate: Date;
      status: string;
    },
  ) {
    if (!payload.studentId) return;
    const values = {
      studentId: payload.studentId,
      classId: payload.classId,
      sectionId: payload.sectionId,
      paymentDate: payload.purchaseDate,
      amount: payload.paidAmount,
      note: payload.details,
      status: payload.status === "pending" ? "pending" : payload.status === "cancelled" ? "cancelled" : "paid",
      updatedAt: new Date(),
    };
    const [existing] = await this.db
      .select({ id: lmsPurchaseLogs.id })
      .from(lmsPurchaseLogs)
      .where(and(eq(lmsPurchaseLogs.tenantId, tenantId), eq(lmsPurchaseLogs.enrollId, enrollId)))
      .limit(1);
    if (existing) {
      await this.db.update(lmsPurchaseLogs).set(values).where(eq(lmsPurchaseLogs.id, existing.id));
      return;
    }
    await this.db.insert(lmsPurchaseLogs).values({ tenantId, enrollId, ...values });
  }

  private async purchasePayload(tenantId: string, body: Record<string, unknown>) {
    const studentId = required(body.studentId, "Student");
    const [student] = await this.db
      .select({ id: students.id, classId: students.classId, sectionId: students.sectionId })
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
      .limit(1);
    if (!student) throw new BadRequestException("Student was not found.");
    const status = (optionalText(body.status) ?? "paid").toLowerCase();
    if (!["paid", "pending", "cancelled"].includes(status)) throw new BadRequestException("Pick a status.");
    const dateRaw = optionalText(body.paymentDate);
    const paymentDate = dateRaw ? new Date(dateRaw) : new Date();
    if (Number.isNaN(paymentDate.getTime())) throw new BadRequestException("Payment date is not valid.");
    const fileName = optionalText(body.fileName);
    const fileData = this.purchaseFile(optionalText(body.fileData));
    return {
      studentId,
      classId: optionalText(body.classId) ?? student.classId,
      sectionId: optionalText(body.sectionId) ?? student.sectionId,
      paymentDate,
      amount: numberValue(body.amount ?? 0, "Amount").toFixed(2),
      note: optionalText(body.note),
      fileName: fileData ? fileName ?? "receipt" : null,
      fileData,
      status,
    };
  }

  private purchaseFile(value: string | null) {
    if (!value) return null;
    if (!/^data:(image\/(png|jpe?g|webp)|application\/pdf);base64,[A-Za-z0-9+/=]+$/.test(value)) {
      throw new BadRequestException("File must be jpg, jpeg, png, webp, or pdf.");
    }
    if (value.length > 2_800_000) throw new BadRequestException("File is too large.");
    return value;
  }

  private async requirePurchase(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: lmsPurchaseLogs.id })
      .from(lmsPurchaseLogs)
      .where(and(eq(lmsPurchaseLogs.id, id), eq(lmsPurchaseLogs.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Purchase log not found");
  }

  private async requireEnroll(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: lmsCourseEnrolls.id })
      .from(lmsCourseEnrolls)
      .where(and(eq(lmsCourseEnrolls.id, id), eq(lmsCourseEnrolls.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Enrollment not found");
  }

  private async coursePayload(tenantId: string, body: Record<string, unknown>) {
    const title = required(body.title, "Title");
    let categoryId = optionalText(body.categoryId);
    const categoryName = optionalText(body.categoryName);
    if (!categoryId && categoryName) {
      const created = await this.createCourseCategory(tenantId, { name: categoryName });
      categoryId = created?.id ?? null;
    }
    if (!categoryId) throw new BadRequestException("Category is required");
    await this.requireCourseCategory(tenantId, categoryId);
    let subcategoryId = optionalText(body.subcategoryId);
    const subcategoryName = optionalText(body.subcategoryName);
    if (!subcategoryId && subcategoryName) {
      const created = await this.createCourseSubcategory(tenantId, { categoryId, name: subcategoryName });
      subcategoryId = created?.id ?? null;
    }
    if (subcategoryId) {
      const [sub] = await this.db
        .select({ id: lmsCourseSubcategories.id })
        .from(lmsCourseSubcategories)
        .where(
          and(
            eq(lmsCourseSubcategories.id, subcategoryId),
            eq(lmsCourseSubcategories.tenantId, tenantId),
            eq(lmsCourseSubcategories.categoryId, categoryId),
          ),
        )
        .limit(1);
      if (!sub) throw new BadRequestException("SubCategory was not found for that category.");
    }
    const classId = optionalText(body.classId);
    const sectionId = optionalText(body.sectionId);
    if (classId) {
      const [room] = await this.db
        .select({ id: classes.id })
        .from(classes)
        .where(and(eq(classes.id, classId), eq(classes.tenantId, tenantId)))
        .limit(1);
      if (!room) throw new BadRequestException("Class was not found.");
    }
    if (sectionId) {
      if (!classId) throw new BadRequestException("Class is required when a section is selected.");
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
      if (!link) throw new BadRequestException("Section was not found for that class.");
    }
    const instructorId = optionalText(body.instructorId);
    if (instructorId) await this.requireEmployee(tenantId, instructorId);
    const assistantTeacherId = optionalText(body.assistantTeacherId);
    if (assistantTeacherId) await this.requireEmployee(tenantId, assistantTeacherId);
    const subjectId = optionalText(body.subjectId);
    if (subjectId) {
      const [subject] = await this.db
        .select({ id: subjects.id })
        .from(subjects)
        .where(and(eq(subjects.id, subjectId), eq(subjects.tenantId, tenantId)))
        .limit(1);
      if (!subject) throw new BadRequestException("Subject was not found.");
    }
    const relatedCourseId = optionalText(body.relatedCourseId);
    if (relatedCourseId) await this.requireCourse(tenantId, relatedCourseId);
    const certificateTemplateId = optionalText(body.certificateTemplateId);
    const modeOfDelivery = (optionalText(body.modeOfDelivery) ?? "online").toLowerCase();
    if (!["online", "offline", "hybrid"].includes(modeOfDelivery)) throw new BadRequestException("Pick a mode of delivery.");
    const viewScope = (optionalText(body.viewScope) ?? "public").toLowerCase();
    if (!["public", "private"].includes(viewScope)) throw new BadRequestException("Pick a view scope.");
    const isFree = body.isFree === true || body.isFree === "true";
    const price = isFree ? 0 : numberValue(body.price, "Price");
    const discountRaw = optionalText(body.discountPrice);
    const discountPrice = discountRaw ? numberValue(body.discountPrice, "Discount Price") : null;
    if (discountPrice !== null && discountPrice > price) throw new BadRequestException("Discount price cannot be more than price.");
    const durationRaw = optionalText(body.durationMinutes) ?? (typeof body.durationMinutes === "number" ? String(body.durationMinutes) : null);
    const durationMinutes = durationRaw ? numberValue(body.durationMinutes, "Duration") : null;
    const previewImage = this.courseImage(optionalText(body.previewImage));
    return {
      title,
      categoryId,
      subcategoryId,
      classId,
      sectionId,
      subjectId,
      dripContent: body.dripContent === true || body.dripContent === "true",
      instructorId,
      assistantTeacherId,
      prerequisites: optionalText(body.prerequisites),
      overview: optionalText(body.overview),
      description: optionalText(body.description),
      modeOfDelivery,
      level: optionalText(body.level),
      completeSequence: body.completeSequence === true || body.completeSequence === "true",
      viewScope,
      durationMinutes: durationMinutes === null ? null : Math.round(durationMinutes),
      certificateTemplateId,
      previewImage,
      isFree,
      price: price.toFixed(2),
      discountPrice: discountPrice === null ? null : discountPrice.toFixed(2),
      relatedCourseId,
      metaKeywords: optionalText(body.metaKeywords),
      metaDescription: optionalText(body.metaDescription),
    };
  }

  private publishedFlag(value: unknown, fallback: boolean) {
    if (value === true || value === "true") return true;
    if (value === false || value === "false") return false;
    return fallback;
  }

  private courseImage(value: string | null) {
    if (!value) return null;
    if (!/^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/.test(value)) {
      throw new BadRequestException("Preview image must be jpg, jpeg, png, or webp.");
    }
    if (value.length > 2_800_000) throw new BadRequestException("Preview image is too large.");
    return value;
  }

  private async categoryPayload(tenantId: string, body: Record<string, unknown>, id?: string) {
    const name = required(body.name, "Name");
    const parentId = optionalText(body.parentId);
    if (parentId) {
      if (id && parentId === id) throw new BadRequestException("A category cannot be its own parent.");
      await this.requireCourseCategory(tenantId, parentId);
    }
    const positionRaw = optionalText(body.position) ?? (typeof body.position === "number" ? String(body.position) : null);
    const position = positionRaw ? Math.round(numberValue(body.position, "Position")) : 0;
    const status = (optionalText(body.status) ?? "active").toLowerCase();
    if (!["active", "inactive"].includes(status)) throw new BadRequestException("Pick a status.");
    return {
      name,
      description: optionalText(body.description),
      parentId,
      position,
      status,
      icon: this.courseImage(optionalText(body.icon)),
      thumbnail: this.courseImage(optionalText(body.thumbnail)),
    };
  }

  private async requireCourseLevel(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: lmsCourseLevels.id })
      .from(lmsCourseLevels)
      .where(and(eq(lmsCourseLevels.id, id), eq(lmsCourseLevels.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Level not found");
  }

  private async requireCourseCategory(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: lmsCourseCategories.id })
      .from(lmsCourseCategories)
      .where(and(eq(lmsCourseCategories.id, id), eq(lmsCourseCategories.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Category not found");
  }

  private async requireCourse(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: lmsCourses.id })
      .from(lmsCourses)
      .where(and(eq(lmsCourses.id, id), eq(lmsCourses.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Course not found");
  }
}
