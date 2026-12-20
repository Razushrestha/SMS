import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  academicSections,
  classes,
  employees,
  hrSettings,
  leaveApplications,
  leaveDefines,
  leaveTypes,
  staffDepartments,
  staffDesignations,
  subjects,
  teacherEvaluationSettings,
  teacherEvaluations,
  users,
  type Database,
} from "@nepatronix/db";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { DB } from "../db/db.module";
import type { AuthUser } from "../auth/current-user.decorator";

function required(value: unknown, label: string) {
  if (typeof value !== "string" || !value.trim()) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function inclusiveDays(from: string, to: string) {
  const start = Date.parse(`${from}T00:00:00`);
  const end = Date.parse(`${to}T00:00:00`);
  if (!Number.isFinite(start) || !Number.isFinite(end)) throw new BadRequestException("Leave dates are invalid");
  if (end < start) throw new BadRequestException("Leave to must be on or after leave from");
  return Math.round((end - start) / 86_400_000) + 1;
}

const LEAVE_DEFINE_ROLES = new Set(["admin", "principal", "management_staff", "teacher", "accountant", "store_manager", "other", "student"]);

function quotaRole(user: AuthUser, staffRole?: string | null) {
  if (staffRole && LEAVE_DEFINE_ROLES.has(staffRole)) return staffRole;
  if (user.role === "employee" || user.role === "parent") return "other";
  if (LEAVE_DEFINE_ROLES.has(user.role)) return user.role;
  return "other";
}

function unique(error: unknown) {
  const code = (error as { code?: string; cause?: { code?: string } }).code ?? (error as { cause?: { code?: string } }).cause?.code;
  return code === "23505";
}

@Injectable()
export class HrService {
  constructor(@Inject(DB) private readonly db: Database) {}

  listDesignations(tenantId: string) {
    return this.db
      .select({ id: staffDesignations.id, name: staffDesignations.name })
      .from(staffDesignations)
      .where(eq(staffDesignations.tenantId, tenantId))
      .orderBy(staffDesignations.name);
  }

  async saveDesignation(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = { name: required(body.name ?? body.title, "Designation title") };
    try {
      if (id) {
        await this.requireDesignation(tenantId, id);
        await this.db.update(staffDesignations).set(values).where(eq(staffDesignations.id, id));
        return (await this.listDesignations(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(staffDesignations).values({ tenantId, ...values }).returning({ id: staffDesignations.id });
      return (await this.listDesignations(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That designation already exists.");
      throw error;
    }
  }

  async deleteDesignation(tenantId: string, id: string) {
    await this.requireDesignation(tenantId, id);
    await this.db.delete(staffDesignations).where(and(eq(staffDesignations.id, id), eq(staffDesignations.tenantId, tenantId)));
    return { ok: true };
  }

  listDepartments(tenantId: string) {
    return this.db
      .select({ id: staffDepartments.id, name: staffDepartments.name })
      .from(staffDepartments)
      .where(eq(staffDepartments.tenantId, tenantId))
      .orderBy(staffDepartments.name);
  }

  async saveDepartment(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = { name: required(body.name ?? body.title, "Department name") };
    try {
      if (id) {
        await this.requireDepartment(tenantId, id);
        await this.db.update(staffDepartments).set(values).where(eq(staffDepartments.id, id));
        return (await this.listDepartments(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(staffDepartments).values({ tenantId, ...values }).returning({ id: staffDepartments.id });
      return (await this.listDepartments(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That department already exists.");
      throw error;
    }
  }

  async deleteDepartment(tenantId: string, id: string) {
    await this.requireDepartment(tenantId, id);
    await this.db.delete(staffDepartments).where(and(eq(staffDepartments.id, id), eq(staffDepartments.tenantId, tenantId)));
    return { ok: true };
  }

  async getDueFeesLogin(tenantId: string) {
    const [row] = await this.db
      .select({ dueFeesLogin: hrSettings.dueFeesLogin })
      .from(hrSettings)
      .where(eq(hrSettings.tenantId, tenantId))
      .limit(1);
    return { allowed: row?.dueFeesLogin ?? true };
  }

  async saveDueFeesLogin(tenantId: string, body: Record<string, unknown>) {
    if (typeof body.allowed !== "boolean") throw new BadRequestException("Choose enable or disable.");
    const values = { dueFeesLogin: body.allowed, updatedAt: new Date() };
    await this.db.insert(hrSettings).values({ tenantId, ...values }).onConflictDoUpdate({ target: hrSettings.tenantId, set: values });
    return this.getDueFeesLogin(tenantId);
  }

  async listEvaluations(
    tenantId: string,
    query: { status?: string; classId?: string; subjectId?: string; sectionId?: string; teacherId?: string; submittedBy?: string },
  ) {
    const filters = [eq(teacherEvaluations.tenantId, tenantId)];
    if (query.status === "approved" || query.status === "pending") filters.push(eq(teacherEvaluations.status, query.status));
    if (query.classId) filters.push(eq(teacherEvaluations.classId, query.classId));
    if (query.subjectId) filters.push(eq(teacherEvaluations.subjectId, query.subjectId));
    if (query.sectionId) filters.push(eq(teacherEvaluations.sectionId, query.sectionId));
    if (query.teacherId) filters.push(eq(teacherEvaluations.teacherId, query.teacherId));
    if (query.submittedBy) filters.push(eq(teacherEvaluations.submittedBy, query.submittedBy));
    const rows = await this.db
      .select({
        id: teacherEvaluations.id,
        staffCode: employees.staffCode,
        teacherName: employees.name,
        submittedBy: teacherEvaluations.submittedBy,
        className: classes.name,
        sectionName: academicSections.name,
        subjectName: subjects.name,
        rating: teacherEvaluations.rating,
        comment: teacherEvaluations.comment,
        status: teacherEvaluations.status,
        createdAt: teacherEvaluations.createdAt,
      })
      .from(teacherEvaluations)
      .innerJoin(employees, eq(employees.id, teacherEvaluations.teacherId))
      .innerJoin(classes, eq(classes.id, teacherEvaluations.classId))
      .leftJoin(academicSections, eq(academicSections.id, teacherEvaluations.sectionId))
      .leftJoin(subjects, eq(subjects.id, teacherEvaluations.subjectId))
      .where(and(...filters))
      .orderBy(desc(teacherEvaluations.createdAt));
    return rows;
  }

  async createEvaluation(user: AuthUser, body: Record<string, unknown>) {
    const settings = await this.getEvaluationSettings(user.tenantId);
    if (!settings.evaluationEnabled) throw new BadRequestException("Teacher evaluation is disabled.");
    if (user.role === "student" && settings.submittedBy !== "student") {
      throw new BadRequestException("Only students may submit this evaluation.");
    }
    if (user.role === "parent" && settings.submittedBy !== "parent") {
      throw new BadRequestException("Only parents may submit this evaluation.");
    }
    const teacherId = required(body.teacherId, "Teacher");
    const classId = required(body.classId, "Class");
    const [teacher] = await this.db
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.id, teacherId), eq(employees.tenantId, user.tenantId), eq(employees.staffRole, "teacher")))
      .limit(1);
    if (!teacher) throw new BadRequestException("Choose a valid teacher.");
    const [klass] = await this.db
      .select({ id: classes.id })
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.tenantId, user.tenantId)))
      .limit(1);
    if (!klass) throw new BadRequestException("Choose a valid class.");
    const sectionId = typeof body.sectionId === "string" && body.sectionId.trim() ? body.sectionId.trim() : null;
    if (sectionId) {
      const [section] = await this.db
        .select({ id: academicSections.id })
        .from(academicSections)
        .where(and(eq(academicSections.id, sectionId), eq(academicSections.tenantId, user.tenantId)))
        .limit(1);
      if (!section) throw new BadRequestException("Choose a valid section.");
    }
    const subjectId = typeof body.subjectId === "string" && body.subjectId.trim() ? body.subjectId.trim() : null;
    if (subjectId) {
      const [subject] = await this.db
        .select({ id: subjects.id })
        .from(subjects)
        .where(and(eq(subjects.id, subjectId), eq(subjects.tenantId, user.tenantId)))
        .limit(1);
      if (!subject) throw new BadRequestException("Choose a valid subject.");
    }
    const rating = Number(body.rating);
    if (!Number.isFinite(rating) || rating < 0 || rating > 10) throw new BadRequestException("Rating must be between 0 and 10.");
    const [row] = await this.db
      .insert(teacherEvaluations)
      .values({
        tenantId: user.tenantId,
        teacherId,
        classId,
        sectionId,
        subjectId,
        submittedBy: settings.submittedBy,
        rating: rating.toFixed(1),
        comment: typeof body.comment === "string" ? body.comment.trim() : "",
        status: settings.approvalMode === "auto" ? "approved" : "pending",
      })
      .returning({ id: teacherEvaluations.id });
    return (await this.listEvaluations(user.tenantId, {})).find((item) => item.id === row.id);
  }

  async setEvaluationStatus(tenantId: string, id: string, body: Record<string, unknown>) {
    const status = body.status === "approved" ? "approved" : body.status === "pending" ? "pending" : "";
    if (!status) throw new BadRequestException("Status is required");
    const result = await this.db
      .update(teacherEvaluations)
      .set({ status })
      .where(and(eq(teacherEvaluations.id, id), eq(teacherEvaluations.tenantId, tenantId)))
      .returning({ id: teacherEvaluations.id });
    if (!result.length) throw new NotFoundException("Evaluation not found");
    return { ok: true, status };
  }

  private defaultEvaluationSettings() {
    return {
      evaluationEnabled: true,
      approvalMode: "auto" as const,
      submittedBy: "student" as const,
      submissionTime: "any" as const,
    };
  }

  async getEvaluationSettings(tenantId: string) {
    const [row] = await this.db
      .select({
        evaluationEnabled: teacherEvaluationSettings.evaluationEnabled,
        approvalMode: teacherEvaluationSettings.approvalMode,
        submittedBy: teacherEvaluationSettings.submittedBy,
        submissionTime: teacherEvaluationSettings.submissionTime,
      })
      .from(teacherEvaluationSettings)
      .where(eq(teacherEvaluationSettings.tenantId, tenantId))
      .limit(1);
    return { ...this.defaultEvaluationSettings(), ...row };
  }

  async saveEvaluationSettings(tenantId: string, body: Record<string, unknown>) {
    const current = await this.getEvaluationSettings(tenantId);
    const evaluationEnabled =
      typeof body.evaluationEnabled === "boolean" ? body.evaluationEnabled : current.evaluationEnabled;
    const approvalMode = body.approvalMode === "manual" || body.approvalMode === "auto" ? body.approvalMode : current.approvalMode;
    const submittedBy = body.submittedBy === "parent" || body.submittedBy === "student" ? body.submittedBy : current.submittedBy;
    const submissionTime = body.submissionTime === "fixed" || body.submissionTime === "any" ? body.submissionTime : current.submissionTime;
    const values = { evaluationEnabled, approvalMode, submittedBy, submissionTime, updatedAt: new Date() };
    await this.db
      .insert(teacherEvaluationSettings)
      .values({ tenantId, ...values })
      .onConflictDoUpdate({ target: teacherEvaluationSettings.tenantId, set: values });
    return this.getEvaluationSettings(tenantId);
  }

  async deleteEvaluation(tenantId: string, id: string) {
    const result = await this.db
      .delete(teacherEvaluations)
      .where(and(eq(teacherEvaluations.id, id), eq(teacherEvaluations.tenantId, tenantId)))
      .returning({ id: teacherEvaluations.id });
    if (!result.length) throw new NotFoundException("Evaluation not found");
    return { ok: true };
  }

  listLeaveTypes(tenantId: string) {
    return this.db
      .select({ id: leaveTypes.id, name: leaveTypes.name })
      .from(leaveTypes)
      .where(eq(leaveTypes.tenantId, tenantId))
      .orderBy(leaveTypes.name);
  }

  async saveLeaveType(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = { name: required(body.name ?? body.title, "Type name") };
    try {
      if (id) {
        const result = await this.db
          .update(leaveTypes)
          .set(values)
          .where(and(eq(leaveTypes.id, id), eq(leaveTypes.tenantId, tenantId)))
          .returning({ id: leaveTypes.id });
        if (!result.length) throw new NotFoundException("Leave type not found");
        return (await this.listLeaveTypes(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(leaveTypes).values({ tenantId, ...values }).returning({ id: leaveTypes.id });
      return (await this.listLeaveTypes(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That leave type already exists.");
      throw error;
    }
  }

  async deleteLeaveType(tenantId: string, id: string) {
    try {
      const result = await this.db
        .delete(leaveTypes)
        .where(and(eq(leaveTypes.id, id), eq(leaveTypes.tenantId, tenantId)))
        .returning({ id: leaveTypes.id });
      if (!result.length) throw new NotFoundException("Leave type not found");
      return { ok: true };
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      const code = (error as { code?: string; cause?: { code?: string } }).code ?? (error as { cause?: { code?: string } }).cause?.code;
      if (code === "23503") throw new BadRequestException("This leave type is used on a leave application.");
      throw error;
    }
  }

  listLeaveDefines(tenantId: string) {
    return this.db
      .select({
        id: leaveDefines.id,
        staffRole: leaveDefines.staffRole,
        typeId: leaveDefines.typeId,
        leaveType: leaveTypes.name,
        days: leaveDefines.days,
      })
      .from(leaveDefines)
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveDefines.typeId))
      .where(eq(leaveDefines.tenantId, tenantId))
      .orderBy(leaveTypes.name, leaveDefines.staffRole);
  }

  async saveLeaveDefine(tenantId: string, body: Record<string, unknown>, id?: string) {
    const staffRole = required(body.staffRole ?? body.role, "Role");
    if (!LEAVE_DEFINE_ROLES.has(staffRole)) throw new BadRequestException("Choose a valid role.");
    const typeId = required(body.typeId ?? body.leaveTypeId, "Leave type");
    const [type] = await this.db
      .select({ id: leaveTypes.id })
      .from(leaveTypes)
      .where(and(eq(leaveTypes.id, typeId), eq(leaveTypes.tenantId, tenantId)))
      .limit(1);
    if (!type) throw new BadRequestException("Choose a valid leave type.");
    const days = Number(body.days);
    if (!Number.isInteger(days) || days < 0) throw new BadRequestException("Days must be a whole number.");
    const values = { staffRole, typeId, days };
    try {
      if (id) {
        const result = await this.db
          .update(leaveDefines)
          .set(values)
          .where(and(eq(leaveDefines.id, id), eq(leaveDefines.tenantId, tenantId)))
          .returning({ id: leaveDefines.id });
        if (!result.length) throw new NotFoundException("Leave define not found");
      } else {
        await this.db.insert(leaveDefines).values({ tenantId, ...values });
      }
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That leave type is already defined for this role.");
      throw error;
    }
    return (await this.listLeaveDefines(tenantId)).find((row) => row.typeId === typeId && row.staffRole === staffRole);
  }

  async deleteLeaveDefine(tenantId: string, id: string) {
    const result = await this.db
      .delete(leaveDefines)
      .where(and(eq(leaveDefines.id, id), eq(leaveDefines.tenantId, tenantId)))
      .returning({ id: leaveDefines.id });
    if (!result.length) throw new NotFoundException("Leave define not found");
    return { ok: true };
  }

  async leaveBalance(user: AuthUser) {
    const types = await this.listLeaveTypes(user.tenantId);
    const employee = await this.employeeForUser(user);
    const role = quotaRole(user, employee?.staffRole);
    const yearStart = `${new Date().getFullYear()}-01-01`;
    const taken = await this.db
      .select({
        typeId: leaveApplications.typeId,
        days: leaveApplications.days,
        status: leaveApplications.status,
      })
      .from(leaveApplications)
      .where(
        and(
          eq(leaveApplications.tenantId, user.tenantId),
          eq(leaveApplications.applicantUserId, user.id),
          gte(leaveApplications.applyDate, yearStart),
        ),
      );
    const defines = await this.db
      .select({ typeId: leaveDefines.typeId, days: leaveDefines.days })
      .from(leaveDefines)
      .where(and(eq(leaveDefines.tenantId, user.tenantId), eq(leaveDefines.staffRole, role)));
    const quota = new Map(defines.map((row) => [row.typeId, row.days]));
    return types.map((type) => {
      const leaveDays = quota.get(type.id) ?? 0;
      const used = taken.filter((row) => row.typeId === type.id && row.status !== "rejected").reduce((sum, row) => sum + row.days, 0);
      const extraTaken = Math.max(0, used - leaveDays);
      return {
        typeId: type.id,
        type: type.name,
        remainingDays: Math.max(0, leaveDays - used),
        extraTaken,
        leaveTaken: used,
        leaveDays,
      };
    });
  }

  async listAllLeaves(tenantId: string, status?: string) {
    const filters = [eq(leaveApplications.tenantId, tenantId)];
    if (status === "pending" || status === "approved" || status === "rejected") {
      filters.push(eq(leaveApplications.status, status));
    }
    return this.db
      .select({
        id: leaveApplications.id,
        name: sql<string>`coalesce(${employees.name}, ${users.name})`.as("name"),
        type: leaveTypes.name,
        fromDate: leaveApplications.fromDate,
        toDate: leaveApplications.toDate,
        applyDate: leaveApplications.applyDate,
        status: leaveApplications.status,
        reason: leaveApplications.reason,
        fileName: leaveApplications.fileName,
        days: leaveApplications.days,
      })
      .from(leaveApplications)
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveApplications.typeId))
      .innerJoin(users, eq(users.id, leaveApplications.applicantUserId))
      .leftJoin(employees, eq(employees.id, leaveApplications.employeeId))
      .where(and(...filters))
      .orderBy(desc(leaveApplications.createdAt));
  }

  async listMyLeaves(user: AuthUser) {
    return this.db
      .select({
        id: leaveApplications.id,
        type: leaveTypes.name,
        fromDate: leaveApplications.fromDate,
        toDate: leaveApplications.toDate,
        applyDate: leaveApplications.applyDate,
        status: leaveApplications.status,
        reason: leaveApplications.reason,
        fileName: leaveApplications.fileName,
        days: leaveApplications.days,
      })
      .from(leaveApplications)
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveApplications.typeId))
      .where(and(eq(leaveApplications.tenantId, user.tenantId), eq(leaveApplications.applicantUserId, user.id)))
      .orderBy(desc(leaveApplications.createdAt));
  }

  async applyLeave(user: AuthUser, body: Record<string, unknown>) {
    const typeId = required(body.typeId ?? body.leaveTypeId, "Leave type");
    const [type] = await this.db
      .select({ id: leaveTypes.id })
      .from(leaveTypes)
      .where(and(eq(leaveTypes.id, typeId), eq(leaveTypes.tenantId, user.tenantId)))
      .limit(1);
    if (!type) throw new BadRequestException("Choose a valid leave type.");
    const applyDate = required(body.applyDate, "Apply date");
    const fromDate = required(body.fromDate ?? body.leaveFrom, "Leave from");
    const toDate = required(body.toDate ?? body.leaveTo, "Leave to");
    const days = inclusiveDays(fromDate, toDate);
    const employee = await this.employeeForUser(user);
    const fileName = typeof body.fileName === "string" && body.fileName.trim() ? body.fileName.trim() : null;
    const fileData = typeof body.fileData === "string" && body.fileData.startsWith("data:") ? body.fileData : null;
    const [row] = await this.db
      .insert(leaveApplications)
      .values({
        tenantId: user.tenantId,
        applicantUserId: user.id,
        employeeId: employee?.id ?? null,
        typeId,
        applyDate,
        fromDate,
        toDate,
        days,
        reason: typeof body.reason === "string" ? body.reason.trim() : "",
        fileName,
        fileData,
        status: "pending",
      })
      .returning({ id: leaveApplications.id });
    const [saved] = await this.db
      .select({
        id: leaveApplications.id,
        type: leaveTypes.name,
        fromDate: leaveApplications.fromDate,
        toDate: leaveApplications.toDate,
        applyDate: leaveApplications.applyDate,
        status: leaveApplications.status,
        reason: leaveApplications.reason,
        fileName: leaveApplications.fileName,
        days: leaveApplications.days,
      })
      .from(leaveApplications)
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveApplications.typeId))
      .where(eq(leaveApplications.id, row.id));
    return saved;
  }

  async setLeaveStatus(tenantId: string, id: string, body: Record<string, unknown>) {
    const status = body.status === "approved" || body.status === "rejected" || body.status === "pending" ? body.status : "";
    if (!status) throw new BadRequestException("Status is required");
    const result = await this.db
      .update(leaveApplications)
      .set({ status })
      .where(and(eq(leaveApplications.id, id), eq(leaveApplications.tenantId, tenantId)))
      .returning({ id: leaveApplications.id });
    if (!result.length) throw new NotFoundException("Leave not found");
    return { ok: true, status };
  }

  async deleteLeave(tenantId: string, id: string) {
    const result = await this.db
      .delete(leaveApplications)
      .where(and(eq(leaveApplications.id, id), eq(leaveApplications.tenantId, tenantId)))
      .returning({ id: leaveApplications.id });
    if (!result.length) throw new NotFoundException("Leave not found");
    return { ok: true };
  }

  async deleteMyLeave(user: AuthUser, id: string) {
    const [row] = await this.db
      .select({ id: leaveApplications.id, status: leaveApplications.status })
      .from(leaveApplications)
      .where(and(eq(leaveApplications.id, id), eq(leaveApplications.tenantId, user.tenantId), eq(leaveApplications.applicantUserId, user.id)))
      .limit(1);
    if (!row) throw new NotFoundException("Leave not found");
    if (row.status === "approved") throw new BadRequestException("Approved leave cannot be deleted.");
    await this.db.delete(leaveApplications).where(eq(leaveApplications.id, id));
    return { ok: true };
  }

  private async employeeForUser(user: AuthUser) {
    if (!user.email) return null;
    const [row] = await this.db
      .select({ id: employees.id, staffRole: employees.staffRole })
      .from(employees)
      .where(and(eq(employees.tenantId, user.tenantId), eq(employees.email, user.email)))
      .limit(1);
    return row ?? null;
  }

  private async requireDesignation(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: staffDesignations.id })
      .from(staffDesignations)
      .where(and(eq(staffDesignations.id, id), eq(staffDesignations.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Designation not found");
  }

  private async requireDepartment(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: staffDepartments.id })
      .from(staffDepartments)
      .where(and(eq(staffDepartments.id, id), eq(staffDepartments.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Department not found");
  }
}
