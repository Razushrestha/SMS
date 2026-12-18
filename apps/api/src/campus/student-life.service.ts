import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  academicSections,
  behaviourIncidents,
  behaviourSettings,
  classes,
  dormitories,
  dormitoryRooms,
  dormitoryTypes,
  employees,
  libraryBookCategories,
  libraryBooks,
  libraryIssues,
  libraryMembers,
  studentCategories,
  studentExtraClasses,
  studentGroupMembers,
  studentGroups,
  studentIncidents,
  smsSendingTimes,
  studentInfoSettings,
  students,
  subjectCatalog,
  type Database,
} from "@nepatronix/db";
import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { linkedStudentIds } from "../auth/children";
import type { AuthUser } from "../auth/current-user.decorator";
import { DB } from "../db/db.module";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function optional(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function requiredPoints(value: unknown) {
  const n = typeof value === "number" ? value : Number(String(value ?? "").trim());
  if (!Number.isInteger(n) || n < 0 || n > 999) throw new BadRequestException("Point is required");
  return n;
}

function asBool(value: unknown) {
  return value === true || value === "true" || value === 1 || value === "1";
}

function unique(error: unknown) {
  return typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "23505";
}

function dateKey(value: unknown, label: string) {
  const text = required(value, label);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) throw new BadRequestException(`${label} is not a valid date.`);
  return text;
}

function clockTime(value: unknown) {
  const text = required(value, "Start time");
  const match = text.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (!match) throw new BadRequestException("Start time is not valid.");
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (hour < 0 || hour > 23 || minute < 0 || minute > 59) throw new BadRequestException("Start time is not valid.");
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

function smsTimeStatus(value: unknown) {
  const status = required(value, "Status").toLowerCase();
  if (status !== "pending" && status !== "enable" && status !== "disable") {
    throw new BadRequestException("Status must be Pending, Enable, or Disable.");
  }
  return status;
}

@Injectable()
export class StudentLifeService {
  constructor(@Inject(DB) private readonly db: Database) {}

  listCategories(tenantId: string) {
    return this.db.select().from(studentCategories).where(eq(studentCategories.tenantId, tenantId)).orderBy(studentCategories.name);
  }

  async saveCategory(tenantId: string, body: Record<string, unknown>, id?: string) {
    const name = required(body.name, "Name");
    try {
      if (id) {
        await this.requireCategory(tenantId, id);
        await this.db.update(studentCategories).set({ name }).where(and(eq(studentCategories.id, id), eq(studentCategories.tenantId, tenantId)));
        return (await this.listCategories(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(studentCategories).values({ tenantId, name }).returning({ id: studentCategories.id });
      return (await this.listCategories(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (unique(error)) throw new ConflictException("That category already exists.");
      throw error;
    }
  }

  async deleteCategory(tenantId: string, id: string) {
    await this.requireCategory(tenantId, id);
    await this.db.delete(studentCategories).where(and(eq(studentCategories.id, id), eq(studentCategories.tenantId, tenantId)));
    return { ok: true };
  }

  async listGroups(tenantId: string) {
    const groups = await this.db.select().from(studentGroups).where(eq(studentGroups.tenantId, tenantId)).orderBy(studentGroups.name);
    const members = await this.db
      .select({
        id: studentGroupMembers.id,
        groupId: studentGroupMembers.groupId,
        studentId: studentGroupMembers.studentId,
        studentName: students.name,
      })
      .from(studentGroupMembers)
      .innerJoin(students, eq(students.id, studentGroupMembers.studentId))
      .where(eq(studentGroupMembers.tenantId, tenantId));
    return groups.map((group) => ({ ...group, members: members.filter((row) => row.groupId === group.id) }));
  }

  async saveGroup(tenantId: string, body: Record<string, unknown>, id?: string) {
    const name = required(body.name, "Name");
    try {
      if (id) {
        await this.requireGroup(tenantId, id);
        await this.db.update(studentGroups).set({ name }).where(and(eq(studentGroups.id, id), eq(studentGroups.tenantId, tenantId)));
      } else {
        const [row] = await this.db.insert(studentGroups).values({ tenantId, name }).returning({ id: studentGroups.id });
        id = row.id;
      }
    } catch (error) {
      if (unique(error)) throw new ConflictException("That group already exists.");
      throw error;
    }
    return (await this.listGroups(tenantId)).find((row) => row.id === id);
  }

  async deleteGroup(tenantId: string, id: string) {
    await this.requireGroup(tenantId, id);
    await this.db.delete(studentGroups).where(and(eq(studentGroups.id, id), eq(studentGroups.tenantId, tenantId)));
    return { ok: true };
  }

  async addGroupMember(tenantId: string, body: Record<string, unknown>) {
    const groupId = required(body.groupId, "Group");
    const studentId = required(body.studentId, "Student");
    await this.requireGroup(tenantId, groupId);
    await this.requireStudent(tenantId, studentId);
    try {
      await this.db.insert(studentGroupMembers).values({ tenantId, groupId, studentId });
    } catch (error) {
      if (unique(error)) throw new ConflictException("That student is already in the group.");
      throw error;
    }
    return (await this.listGroups(tenantId)).find((row) => row.id === groupId);
  }

  async removeGroupMember(tenantId: string, id: string) {
    await this.db.delete(studentGroupMembers).where(and(eq(studentGroupMembers.id, id), eq(studentGroupMembers.tenantId, tenantId)));
    return { ok: true };
  }

  async listExtraClasses(tenantId: string) {
    const home = alias(classes, "home_class");
    return this.db
      .select({
        id: studentExtraClasses.id,
        studentId: studentExtraClasses.studentId,
        studentName: students.name,
        classId: studentExtraClasses.classId,
        className: classes.name,
        homeClass: home.name,
      })
      .from(studentExtraClasses)
      .innerJoin(students, eq(students.id, studentExtraClasses.studentId))
      .innerJoin(classes, eq(classes.id, studentExtraClasses.classId))
      .innerJoin(home, eq(home.id, students.classId))
      .where(eq(studentExtraClasses.tenantId, tenantId))
      .orderBy(students.name);
  }

  async addExtraClass(tenantId: string, body: Record<string, unknown>) {
    const studentId = required(body.studentId, "Student");
    const classId = required(body.classId, "Class");
    const [student] = await this.db
      .select({ id: students.id, classId: students.classId })
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
      .limit(1);
    if (!student) throw new NotFoundException("Student not found.");
    if (student.classId === classId) throw new BadRequestException("Pick an extra class. Billing stays on the home class.");
    const [room] = await this.db.select({ id: classes.id }).from(classes).where(and(eq(classes.id, classId), eq(classes.tenantId, tenantId))).limit(1);
    if (!room) throw new BadRequestException("Class was not found.");
    try {
      await this.db.insert(studentExtraClasses).values({ tenantId, studentId, classId });
    } catch (error) {
      if (unique(error)) throw new ConflictException("That extra class is already assigned.");
      throw error;
    }
    return this.listExtraClasses(tenantId);
  }

  async deleteExtraClass(tenantId: string, id: string) {
    await this.db.delete(studentExtraClasses).where(and(eq(studentExtraClasses.id, id), eq(studentExtraClasses.tenantId, tenantId)));
    return { ok: true };
  }

  async getSettings(tenantId: string) {
    const [row] = await this.db.select().from(studentInfoSettings).where(eq(studentInfoSettings.tenantId, tenantId)).limit(1);
    if (row) return row;
    const defaults = { tenantId, smsHour: 16, smsMinute: 0 };
    try {
      await this.db.insert(studentInfoSettings).values(defaults);
    } catch {
      const [again] = await this.db.select().from(studentInfoSettings).where(eq(studentInfoSettings.tenantId, tenantId)).limit(1);
      if (again) return again;
    }
    return defaults;
  }

  async saveSettings(tenantId: string, body: Record<string, unknown>) {
    const smsHour = Math.round(Number(body.smsHour ?? 16));
    const smsMinute = Math.round(Number(body.smsMinute ?? 0));
    if (smsHour < 0 || smsHour > 23) throw new BadRequestException("Hour must be 0–23.");
    if (smsMinute < 0 || smsMinute > 59) throw new BadRequestException("Minute must be 0–59.");
    await this.getSettings(tenantId);
    await this.db
      .update(studentInfoSettings)
      .set({ smsHour, smsMinute, updatedAt: new Date() })
      .where(eq(studentInfoSettings.tenantId, tenantId));
    return this.getSettings(tenantId);
  }

  listSmsTimes(tenantId: string) {
    return this.db.select().from(smsSendingTimes).where(eq(smsSendingTimes.tenantId, tenantId)).orderBy(smsSendingTimes.sendTime);
  }

  async saveSmsTime(tenantId: string, body: Record<string, unknown>, id?: string) {
    const sendTime = clockTime(body.sendTime);
    const status = smsTimeStatus(body.status);
    try {
      if (id) {
        await this.requireSmsTime(tenantId, id);
        await this.db
          .update(smsSendingTimes)
          .set({ sendTime, status })
          .where(and(eq(smsSendingTimes.id, id), eq(smsSendingTimes.tenantId, tenantId)));
      } else {
        const [row] = await this.db.insert(smsSendingTimes).values({ tenantId, sendTime, status }).returning({ id: smsSendingTimes.id });
        id = row.id;
      }
    } catch (error) {
      if (unique(error)) throw new ConflictException("That sending time already exists.");
      throw error;
    }
    if (status === "enable") {
      const [hour, minute] = sendTime.split(":").map(Number);
      await this.saveSettings(tenantId, { smsHour: hour, smsMinute: minute });
    }
    return (await this.listSmsTimes(tenantId)).find((row) => row.id === id);
  }

  async deleteSmsTime(tenantId: string, id: string) {
    await this.requireSmsTime(tenantId, id);
    await this.db.delete(smsSendingTimes).where(and(eq(smsSendingTimes.id, id), eq(smsSendingTimes.tenantId, tenantId)));
    return { ok: true };
  }

  async getBehaviourSettings(tenantId: string) {
    const defaults = { tenantId, studentComment: true, parentComment: true, studentView: true, parentView: true };
    const [row] = await this.db.select().from(behaviourSettings).where(eq(behaviourSettings.tenantId, tenantId)).limit(1);
    if (row) return row;
    try {
      const [created] = await this.db.insert(behaviourSettings).values(defaults).returning();
      if (created) return created;
    } catch {
      const [again] = await this.db.select().from(behaviourSettings).where(eq(behaviourSettings.tenantId, tenantId)).limit(1);
      if (again) return again;
    }
    return defaults;
  }

  async saveBehaviourSettings(user: AuthUser, body: Record<string, unknown>) {
    if (user.role === "student" || user.role === "parent") throw new ForbiddenException("Staff can change behaviour settings.");
    const current = await this.getBehaviourSettings(user.tenantId);
    const next = {
      studentComment: "studentComment" in body ? asBool(body.studentComment) : current.studentComment,
      parentComment: "parentComment" in body ? asBool(body.parentComment) : current.parentComment,
      studentView: "studentView" in body ? asBool(body.studentView) : current.studentView,
      parentView: "parentView" in body ? asBool(body.parentView) : current.parentView,
      updatedAt: new Date(),
    };
    await this.db.update(behaviourSettings).set(next).where(eq(behaviourSettings.tenantId, user.tenantId));
    return this.getBehaviourSettings(user.tenantId);
  }

  listIncidents(tenantId: string) {
    return this.db.select().from(behaviourIncidents).where(eq(behaviourIncidents.tenantId, tenantId)).orderBy(behaviourIncidents.name);
  }

  async saveIncident(tenantId: string, body: Record<string, unknown>, id?: string) {
    const name = required(body.name ?? body.title, "Title");
    const points = requiredPoints(body.points ?? body.point);
    const negative = asBool(body.negative);
    const description = optional(body.description);
    try {
      if (id) {
        await this.requireIncident(tenantId, id);
        await this.db
          .update(behaviourIncidents)
          .set({ name, points, negative, description })
          .where(and(eq(behaviourIncidents.id, id), eq(behaviourIncidents.tenantId, tenantId)));
        return (await this.listIncidents(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db
        .insert(behaviourIncidents)
        .values({ tenantId, name, points, negative, description })
        .returning({ id: behaviourIncidents.id });
      return (await this.listIncidents(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (unique(error)) throw new ConflictException("That incident already exists.");
      throw error;
    }
  }

  async deleteIncident(tenantId: string, id: string) {
    await this.requireIncident(tenantId, id);
    await this.db.delete(behaviourIncidents).where(and(eq(behaviourIncidents.id, id), eq(behaviourIncidents.tenantId, tenantId)));
    return { ok: true };
  }

  async listAssignedIncidents(user: AuthUser) {
    const settings = await this.getBehaviourSettings(user.tenantId);
    if (user.role === "student" && !settings.studentView) return [];
    if (user.role === "parent" && !settings.parentView) return [];
    const linked = user.role === "student" || user.role === "parent" ? await linkedStudentIds(this.db, user) : null;
    if (linked && linked.size === 0) return [];
    const scope = [eq(studentIncidents.tenantId, user.tenantId)];
    if (linked) scope.push(inArray(studentIncidents.studentId, [...linked]));
    const rows = await this.db
      .select({
        id: studentIncidents.id,
        incidentId: studentIncidents.incidentId,
        incidentName: behaviourIncidents.name,
        incidentPoints: behaviourIncidents.points,
        incidentNegative: behaviourIncidents.negative,
        incidentDescription: behaviourIncidents.description,
        studentId: studentIncidents.studentId,
        studentName: students.name,
        classId: studentIncidents.classId,
        className: classes.name,
        sectionId: studentIncidents.sectionId,
        sectionName: academicSections.name,
        note: studentIncidents.note,
        studentComment: studentIncidents.studentComment,
        parentComment: studentIncidents.parentComment,
        assignedOn: studentIncidents.assignedOn,
      })
      .from(studentIncidents)
      .innerJoin(behaviourIncidents, eq(behaviourIncidents.id, studentIncidents.incidentId))
      .innerJoin(students, eq(students.id, studentIncidents.studentId))
      .leftJoin(classes, eq(classes.id, studentIncidents.classId))
      .leftJoin(academicSections, eq(academicSections.id, studentIncidents.sectionId))
      .where(and(...scope))
      .orderBy(desc(studentIncidents.assignedOn));
    return rows;
  }

  async assignIncident(user: AuthUser, body: Record<string, unknown>) {
    if (user.role === "student" || user.role === "parent") throw new ForbiddenException("Staff can assign incidents.");
    const tenantId = user.tenantId;
    const incidentId = required(body.incidentId, "Incident");
    const studentId = required(body.studentId, "Student");
    await this.requireIncident(tenantId, incidentId);
    const [student] = await this.db
      .select({ id: students.id, classId: students.classId, sectionId: students.sectionId })
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.tenantId, tenantId)))
      .limit(1);
    if (!student) throw new NotFoundException("Student not found.");
    await this.db.insert(studentIncidents).values({
      tenantId,
      incidentId,
      studentId,
      classId: optional(body.classId) ?? student.classId,
      sectionId: optional(body.sectionId) ?? student.sectionId,
      note: optional(body.note),
      assignedOn: dateKey(body.assignedOn ?? new Date().toISOString().slice(0, 10), "Date"),
    });
    return this.listAssignedIncidents(user);
  }

  async saveAssignmentComment(user: AuthUser, id: string, body: Record<string, unknown>) {
    const [row] = await this.db
      .select({ id: studentIncidents.id, studentId: studentIncidents.studentId })
      .from(studentIncidents)
      .where(and(eq(studentIncidents.id, id), eq(studentIncidents.tenantId, user.tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Incident assignment not found.");
    const settings = await this.getBehaviourSettings(user.tenantId);
    if (user.role === "student" || user.role === "parent") {
      const linked = await linkedStudentIds(this.db, user);
      if (!linked.has(row.studentId)) throw new ForbiddenException("That incident is not available.");
    }
    const patch: { studentComment?: string | null; parentComment?: string | null } = {};
    if (user.role === "student") {
      if (!settings.studentComment) throw new ForbiddenException("Student comments are disabled.");
      patch.studentComment = optional(body.studentComment ?? body.comment);
    } else if (user.role === "parent") {
      if (!settings.parentComment) throw new ForbiddenException("Parent comments are disabled.");
      patch.parentComment = optional(body.parentComment ?? body.comment);
    } else {
      if ("studentComment" in body) patch.studentComment = optional(body.studentComment);
      if ("parentComment" in body) patch.parentComment = optional(body.parentComment);
      if ("note" in body) {
        await this.db
          .update(studentIncidents)
          .set({ note: optional(body.note), ...patch })
          .where(and(eq(studentIncidents.id, id), eq(studentIncidents.tenantId, user.tenantId)));
        return this.listAssignedIncidents(user);
      }
    }
    if (!Object.keys(patch).length) throw new BadRequestException("Comment is required.");
    await this.db.update(studentIncidents).set(patch).where(and(eq(studentIncidents.id, id), eq(studentIncidents.tenantId, user.tenantId)));
    return this.listAssignedIncidents(user);
  }

  async deleteAssignedIncident(user: AuthUser, id: string) {
    if (user.role === "student" || user.role === "parent") throw new ForbiddenException("Staff can remove assigned incidents.");
    await this.db.delete(studentIncidents).where(and(eq(studentIncidents.id, id), eq(studentIncidents.tenantId, user.tenantId)));
    return { ok: true };
  }

  listBookCategories(tenantId: string) {
    return this.db.select().from(libraryBookCategories).where(eq(libraryBookCategories.tenantId, tenantId)).orderBy(libraryBookCategories.name);
  }

  async saveBookCategory(tenantId: string, body: Record<string, unknown>, id?: string) {
    const name = required(body.name, "Name");
    try {
      if (id) {
        await this.db.update(libraryBookCategories).set({ name }).where(and(eq(libraryBookCategories.id, id), eq(libraryBookCategories.tenantId, tenantId)));
        return (await this.listBookCategories(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(libraryBookCategories).values({ tenantId, name }).returning({ id: libraryBookCategories.id });
      return (await this.listBookCategories(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (unique(error)) throw new ConflictException("That category already exists.");
      throw error;
    }
  }

  async deleteBookCategory(tenantId: string, id: string) {
    await this.db.delete(libraryBookCategories).where(and(eq(libraryBookCategories.id, id), eq(libraryBookCategories.tenantId, tenantId)));
    return { ok: true };
  }

  async listBooks(tenantId: string) {
    return this.db
      .select({
        id: libraryBooks.id,
        title: libraryBooks.title,
        author: libraryBooks.author,
        copies: libraryBooks.copies,
        categoryId: libraryBooks.categoryId,
        categoryName: libraryBookCategories.name,
        subjectId: libraryBooks.subjectId,
        subjectName: subjectCatalog.name,
      })
      .from(libraryBooks)
      .leftJoin(libraryBookCategories, eq(libraryBookCategories.id, libraryBooks.categoryId))
      .leftJoin(subjectCatalog, eq(subjectCatalog.id, libraryBooks.subjectId))
      .where(eq(libraryBooks.tenantId, tenantId))
      .orderBy(libraryBooks.title);
  }

  async saveBook(tenantId: string, body: Record<string, unknown>, id?: string) {
    const title = required(body.title, "Title");
    const copies = Math.max(1, Math.round(Number(body.copies ?? 1)));
    const values = {
      title,
      author: optional(body.author),
      copies,
      categoryId: optional(body.categoryId),
      subjectId: optional(body.subjectId),
    };
    if (id) {
      await this.db.update(libraryBooks).set(values).where(and(eq(libraryBooks.id, id), eq(libraryBooks.tenantId, tenantId)));
      return (await this.listBooks(tenantId)).find((row) => row.id === id);
    }
    const [row] = await this.db.insert(libraryBooks).values({ tenantId, ...values }).returning({ id: libraryBooks.id });
    return (await this.listBooks(tenantId)).find((item) => item.id === row.id);
  }

  async deleteBook(tenantId: string, id: string) {
    await this.db.delete(libraryBooks).where(and(eq(libraryBooks.id, id), eq(libraryBooks.tenantId, tenantId)));
    return { ok: true };
  }

  async listMembers(tenantId: string) {
    return this.db
      .select({
        id: libraryMembers.id,
        studentId: libraryMembers.studentId,
        employeeId: libraryMembers.employeeId,
        name: sql<string>`coalesce(${students.name}, ${employees.name})`,
        kind: sql<string>`case when ${libraryMembers.studentId} is null then 'staff' else 'student' end`,
      })
      .from(libraryMembers)
      .leftJoin(students, eq(students.id, libraryMembers.studentId))
      .leftJoin(employees, eq(employees.id, libraryMembers.employeeId))
      .where(eq(libraryMembers.tenantId, tenantId))
      .orderBy(sql`coalesce(${students.name}, ${employees.name})`);
  }

  async addMember(tenantId: string, body: Record<string, unknown>) {
    const studentId = optional(body.studentId);
    const employeeId = optional(body.employeeId);
    if (!studentId && !employeeId) throw new BadRequestException("Pick a student or staff member.");
    if (studentId && employeeId) throw new BadRequestException("Pick either a student or staff member.");
    try {
      await this.db.insert(libraryMembers).values({ tenantId, studentId, employeeId });
    } catch (error) {
      if (unique(error)) throw new ConflictException("That member is already in the library.");
      throw error;
    }
    return this.listMembers(tenantId);
  }

  async deleteMember(tenantId: string, id: string) {
    await this.db.delete(libraryMembers).where(and(eq(libraryMembers.id, id), eq(libraryMembers.tenantId, tenantId)));
    return { ok: true };
  }

  async listIssues(tenantId: string, openOnly = false) {
    const rows = await this.db
      .select({
        id: libraryIssues.id,
        bookId: libraryIssues.bookId,
        bookTitle: libraryBooks.title,
        memberId: libraryIssues.memberId,
        memberName: sql<string>`coalesce(${students.name}, ${employees.name})`,
        issuedOn: libraryIssues.issuedOn,
        dueOn: libraryIssues.dueOn,
        returnedOn: libraryIssues.returnedOn,
      })
      .from(libraryIssues)
      .innerJoin(libraryBooks, eq(libraryBooks.id, libraryIssues.bookId))
      .innerJoin(libraryMembers, eq(libraryMembers.id, libraryIssues.memberId))
      .leftJoin(students, eq(students.id, libraryMembers.studentId))
      .leftJoin(employees, eq(employees.id, libraryMembers.employeeId))
      .where(eq(libraryIssues.tenantId, tenantId))
      .orderBy(desc(libraryIssues.issuedOn));
    return openOnly ? rows.filter((row) => !row.returnedOn) : rows;
  }

  async issueBook(tenantId: string, body: Record<string, unknown>) {
    const bookId = required(body.bookId, "Book");
    const memberId = required(body.memberId, "Member");
    await this.db.insert(libraryIssues).values({
      tenantId,
      bookId,
      memberId,
      issuedOn: dateKey(body.issuedOn ?? new Date().toISOString().slice(0, 10), "Issue date"),
      dueOn: optional(body.dueOn),
    });
    return this.listIssues(tenantId, true);
  }

  async returnBook(tenantId: string, id: string) {
    await this.db
      .update(libraryIssues)
      .set({ returnedOn: new Date().toISOString().slice(0, 10) })
      .where(and(eq(libraryIssues.id, id), eq(libraryIssues.tenantId, tenantId), isNull(libraryIssues.returnedOn)));
    return { ok: true };
  }

  listDormitoryTypes(tenantId: string) {
    return this.db.select().from(dormitoryTypes).where(eq(dormitoryTypes.tenantId, tenantId)).orderBy(dormitoryTypes.name);
  }

  async saveDormitoryType(tenantId: string, body: Record<string, unknown>, id?: string) {
    const name = required(body.name, "Name");
    try {
      if (id) {
        await this.db.update(dormitoryTypes).set({ name }).where(and(eq(dormitoryTypes.id, id), eq(dormitoryTypes.tenantId, tenantId)));
        return (await this.listDormitoryTypes(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(dormitoryTypes).values({ tenantId, name }).returning({ id: dormitoryTypes.id });
      return (await this.listDormitoryTypes(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (unique(error)) throw new ConflictException("That room type already exists.");
      throw error;
    }
  }

  async deleteDormitoryType(tenantId: string, id: string) {
    await this.db.delete(dormitoryTypes).where(and(eq(dormitoryTypes.id, id), eq(dormitoryTypes.tenantId, tenantId)));
    return { ok: true };
  }

  async listDormitories(tenantId: string) {
    return this.db
      .select({
        id: dormitories.id,
        name: dormitories.name,
        address: dormitories.address,
        typeId: dormitories.typeId,
        typeName: dormitoryTypes.name,
      })
      .from(dormitories)
      .leftJoin(dormitoryTypes, eq(dormitoryTypes.id, dormitories.typeId))
      .where(eq(dormitories.tenantId, tenantId))
      .orderBy(dormitories.name);
  }

  async saveDormitory(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = { name: required(body.name, "Name"), address: optional(body.address), typeId: optional(body.typeId) };
    try {
      if (id) {
        await this.db.update(dormitories).set(values).where(and(eq(dormitories.id, id), eq(dormitories.tenantId, tenantId)));
        return (await this.listDormitories(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(dormitories).values({ tenantId, ...values }).returning({ id: dormitories.id });
      return (await this.listDormitories(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (unique(error)) throw new ConflictException("That dormitory already exists.");
      throw error;
    }
  }

  async deleteDormitory(tenantId: string, id: string) {
    await this.db.delete(dormitories).where(and(eq(dormitories.id, id), eq(dormitories.tenantId, tenantId)));
    return { ok: true };
  }

  async listRooms(tenantId: string) {
    return this.db
      .select({
        id: dormitoryRooms.id,
        name: dormitoryRooms.name,
        capacity: dormitoryRooms.capacity,
        dormitoryId: dormitoryRooms.dormitoryId,
        dormitoryName: dormitories.name,
        typeId: dormitoryRooms.typeId,
        typeName: dormitoryTypes.name,
      })
      .from(dormitoryRooms)
      .innerJoin(dormitories, eq(dormitories.id, dormitoryRooms.dormitoryId))
      .leftJoin(dormitoryTypes, eq(dormitoryTypes.id, dormitoryRooms.typeId))
      .where(eq(dormitoryRooms.tenantId, tenantId))
      .orderBy(dormitories.name, dormitoryRooms.name);
  }

  async saveRoom(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = {
      name: required(body.name, "Name"),
      dormitoryId: required(body.dormitoryId, "Dormitory"),
      typeId: optional(body.typeId),
      capacity: Math.max(1, Math.round(Number(body.capacity ?? 1))),
    };
    try {
      if (id) {
        await this.db.update(dormitoryRooms).set(values).where(and(eq(dormitoryRooms.id, id), eq(dormitoryRooms.tenantId, tenantId)));
        return (await this.listRooms(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(dormitoryRooms).values({ tenantId, ...values }).returning({ id: dormitoryRooms.id });
      return (await this.listRooms(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (unique(error)) throw new ConflictException("That room already exists in the dormitory.");
      throw error;
    }
  }

  async deleteRoom(tenantId: string, id: string) {
    await this.db.delete(dormitoryRooms).where(and(eq(dormitoryRooms.id, id), eq(dormitoryRooms.tenantId, tenantId)));
    return { ok: true };
  }

  private async requireSmsTime(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: smsSendingTimes.id })
      .from(smsSendingTimes)
      .where(and(eq(smsSendingTimes.id, id), eq(smsSendingTimes.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Sending time not found.");
  }

  private async requireCategory(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: studentCategories.id }).from(studentCategories).where(and(eq(studentCategories.id, id), eq(studentCategories.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Category not found.");
  }

  private async requireGroup(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: studentGroups.id }).from(studentGroups).where(and(eq(studentGroups.id, id), eq(studentGroups.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Group not found.");
  }

  private async requireIncident(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: behaviourIncidents.id }).from(behaviourIncidents).where(and(eq(behaviourIncidents.id, id), eq(behaviourIncidents.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Incident not found.");
  }

  private async requireStudent(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: students.id }).from(students).where(and(eq(students.id, id), eq(students.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Student not found.");
  }
}
