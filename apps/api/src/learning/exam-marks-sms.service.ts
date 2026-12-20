import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { classes, examRegisterMarks, examTypes, institutes, students, subjects, type Database } from "@nepatronix/db";
import { and, eq } from "drizzle-orm";
import { nepalMobile } from "../common/phone";
import { DB } from "../db/db.module";
import { MessagesService } from "../messages/messages.service";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function receiverOf(value: unknown) {
  const receiver = required(value, "Receiver");
  if (receiver !== "students" && receiver !== "parents" && receiver !== "both") {
    throw new BadRequestException("Choose students, parents, or both.");
  }
  return receiver;
}

function phoneOf(value: string | null | undefined) {
  if (!value) return null;
  try {
    return nepalMobile(value);
  } catch {
    return null;
  }
}

@Injectable()
export class ExamMarksSmsService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly messages: MessagesService,
  ) {}

  async send(tenantId: string, body: Record<string, unknown>) {
    const typeId = required(body.typeId ?? body.examId, "Exam");
    const classId = required(body.classId, "Class");
    const receiver = receiverOf(body.receiver);
    const [exam] = await this.db.select({ id: examTypes.id, name: examTypes.name }).from(examTypes).where(and(eq(examTypes.id, typeId), eq(examTypes.tenantId, tenantId))).limit(1);
    if (!exam) throw new NotFoundException("Exam type not found");
    const [klass] = await this.db.select({ id: classes.id, name: classes.name }).from(classes).where(and(eq(classes.id, classId), eq(classes.tenantId, tenantId))).limit(1);
    if (!klass) throw new NotFoundException("Class not found");
    const people = await this.db
      .select({
        id: students.id,
        name: students.name,
        smsPhone: students.smsPhone,
        fatherMobile: students.fatherMobile,
        motherMobile: students.motherMobile,
        guardianPhone: students.guardianPhone,
      })
      .from(students)
      .where(and(eq(students.tenantId, tenantId), eq(students.classId, classId), eq(students.status, "active")));
    const marks = await this.db
      .select({
        studentId: examRegisterMarks.studentId,
        subjectName: subjects.name,
        obtained: examRegisterMarks.obtained,
      })
      .from(examRegisterMarks)
      .innerJoin(subjects, eq(subjects.id, examRegisterMarks.subjectId))
      .where(and(eq(examRegisterMarks.tenantId, tenantId), eq(examRegisterMarks.typeId, typeId), eq(examRegisterMarks.classId, classId)));
    if (!marks.length) throw new BadRequestException("Add marks in Marks Register first.");
    const byStudent = new Map<string, string[]>();
    for (const row of marks) {
      const list = byStudent.get(row.studentId) ?? [];
      list.push(`${row.subjectName} ${Number(row.obtained).toFixed(2)}`);
      byStudent.set(row.studentId, list);
    }
    const [institute] = await this.db.select({ name: institutes.name }).from(institutes).where(eq(institutes.tenantId, tenantId)).limit(1);
    const school = institute?.name ?? "NEPATRONIX SMS";
    const jobs: Array<{ phone: string; body: string }> = [];
    let skipped = 0;
    for (const person of people) {
      const parts = byStudent.get(person.id);
      if (!parts?.length) continue;
      const text = `${exam.name} marks for ${person.name} (${klass.name}): ${parts.join(", ")}. ${school}`;
      const phones = this.phonesFor(person, receiver);
      if (!phones.length) {
        skipped += 1;
        continue;
      }
      for (const phone of phones) jobs.push({ phone, body: text });
    }
    if (!jobs.length) throw new BadRequestException("No SMS numbers were found for students with saved marks.");
    const result = await this.messages.enqueueMany(tenantId, jobs, "marks");
    return { ...result, skipped, examName: exam.name, className: klass.name };
  }

  private phonesFor(
    person: { smsPhone: string | null; fatherMobile: string | null; motherMobile: string | null; guardianPhone: string | null },
    receiver: "students" | "parents" | "both",
  ) {
    const student = phoneOf(person.smsPhone);
    const parent = phoneOf(person.fatherMobile) || phoneOf(person.guardianPhone) || phoneOf(person.motherMobile);
    const phones = new Set<string>();
    if (receiver !== "parents" && student) phones.add(student);
    if (receiver !== "students" && parent) phones.add(parent);
    return [...phones];
  }
}
