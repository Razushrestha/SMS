import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  academicSections,
  classes,
  examGrades,
  examRegisterMarks,
  examSetups,
  examTypes,
  gradingSettings,
  institutes,
  students,
  subjects,
  type Database,
} from "@nepatronix/db";
import { and, eq } from "drizzle-orm";
import { DB } from "../db/db.module";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function money(value: number) {
  return value.toFixed(2);
}

@Injectable()
export class ExamMarksheetService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async sheet(tenantId: string, typeId: string, subjectId: string, classId: string, sectionId: string) {
    const examId = required(typeId, "Exam");
    const subject = required(subjectId, "Subject");
    const klass = required(classId, "Class");
    const section = required(sectionId, "Section");
    const setup = await this.requireSetup(tenantId, examId, klass, subject, section);
    const [institute] = await this.db
      .select({
        name: institutes.name,
        address: institutes.address,
        email: institutes.email,
        phone: institutes.phone,
        logoUrl: institutes.logoUrl,
      })
      .from(institutes)
      .where(eq(institutes.tenantId, tenantId))
      .limit(1);
    const [settings] = await this.db
      .select({ subjectFailAt: gradingSettings.subjectFailAt, bands: gradingSettings.bands })
      .from(gradingSettings)
      .where(eq(gradingSettings.tenantId, tenantId))
      .limit(1);
    const grades = await this.db
      .select({
        name: examGrades.name,
        percentFrom: examGrades.percentFrom,
        percentTo: examGrades.percentTo,
      })
      .from(examGrades)
      .where(eq(examGrades.tenantId, tenantId));
    const failAt = Number(settings?.subjectFailAt ?? 32);
    const totalMark = Number(setup.examMark);
    const passMark = (totalMark * failAt) / 100;
    const marks = await this.db
      .select({
        studentName: students.name,
        registrationNo: students.registrationNo,
        rollNo: students.rollNo,
        obtained: examRegisterMarks.obtained,
      })
      .from(examRegisterMarks)
      .innerJoin(students, eq(students.id, examRegisterMarks.studentId))
      .where(
        and(
          eq(examRegisterMarks.tenantId, tenantId),
          eq(examRegisterMarks.typeId, examId),
          eq(examRegisterMarks.classId, klass),
          eq(examRegisterMarks.subjectId, subject),
          eq(examRegisterMarks.sectionId, section),
        ),
      );
    const ranked = [...marks].sort((a, b) => {
      const diff = Number(b.obtained) - Number(a.obtained);
      if (diff) return diff;
      return a.studentName.localeCompare(b.studentName);
    });
    let lastScore = Number.NaN;
    let lastPosition = 0;
    const rows = ranked.map((row, index) => {
      const obtained = Number(row.obtained);
      if (obtained !== lastScore) {
        lastPosition = index + 1;
        lastScore = obtained;
      }
      const percent = totalMark > 0 ? (obtained / totalMark) * 100 : 0;
      const passed = percent > failAt;
      return {
        studentName: row.studentName,
        registrationNo: row.registrationNo,
        rollNo: row.rollNo ?? "",
        position: lastPosition,
        totalMark: money(totalMark),
        passMark: money(passMark),
        obtained: money(obtained),
        result: passed ? "Pass" : "Fail",
        grade: this.gradeOf(percent, grades, settings?.bands),
      };
    });
    return {
      examName: setup.examName,
      subjectName: setup.subjectName,
      className: setup.className,
      sectionName: setup.sectionName,
      totalMark: money(totalMark),
      passMark: money(passMark),
      institute: {
        name: institute?.name ?? "NEPATRONIX SMS",
        address: institute?.address ?? "",
        email: institute?.email ?? "",
        phone: institute?.phone ?? "",
        logoUrl: institute?.logoUrl ?? null,
      },
      rows,
    };
  }

  private gradeOf(
    percent: number,
    grades: Array<{ name: string; percentFrom: string; percentTo: string }>,
    bands: Array<{ grade: string; lower: number; upper: number; pass: boolean }> | null | undefined,
  ) {
    const catalog = [...grades].sort((a, b) => Number(b.percentFrom) - Number(a.percentFrom));
    const hit = catalog.find((row) => percent + 0.009 >= Number(row.percentFrom) && percent - 0.009 <= Number(row.percentTo));
    if (hit) return hit.name;
    const fallback = [...(bands ?? [])].sort((a, b) => b.lower - a.lower);
    const band = fallback.find((row) => percent + 0.009 >= row.lower && percent - 0.009 <= row.upper);
    return band?.grade ?? "-";
  }

  private async requireSetup(tenantId: string, typeId: string, classId: string, subjectId: string, sectionId: string) {
    const [setup] = await this.db
      .select({
        examMark: examSetups.examMark,
        examName: examTypes.name,
        className: classes.name,
        sectionName: academicSections.name,
        subjectName: subjects.name,
      })
      .from(examSetups)
      .innerJoin(examTypes, eq(examTypes.id, examSetups.typeId))
      .innerJoin(classes, eq(classes.id, examSetups.classId))
      .innerJoin(academicSections, eq(academicSections.id, examSetups.sectionId))
      .innerJoin(subjects, eq(subjects.id, examSetups.subjectId))
      .where(
        and(
          eq(examSetups.tenantId, tenantId),
          eq(examSetups.typeId, typeId),
          eq(examSetups.classId, classId),
          eq(examSetups.subjectId, subjectId),
          eq(examSetups.sectionId, sectionId),
        ),
      )
      .limit(1);
    if (!setup) throw new NotFoundException("Add exam setup for this exam, class, section, and subject first.");
    return setup;
  }
}
