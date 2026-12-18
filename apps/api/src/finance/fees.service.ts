import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException, forwardRef } from "@nestjs/common";
import {
  accountHeads,
  classes,
  feeCategories,
  feeCategoryClasses,
  feeDiscounts,
  feeInstallmentPlans,
  feeInvoiceItems,
  feeInvoices,
  feeBankPayments,
  feeMethods,
  feePayments,
  feeRefunds,
  feeSettings,
  feeStructures,
  institutes,
  defaultFeeInvoicePrint,
  type FeeInvoicePrint,
  statementEntries,
  students,
  type Database,
} from "@nepatronix/db";
import { randomBytes } from "crypto";
import { and, asc, desc, eq, gte, inArray, lte, ne, sql } from "drizzle-orm";
import type { AuthUser } from "../auth/current-user.decorator";
import { linkedStudentIds } from "../auth/children";
import { AuditService, type Actor } from "../audit/audit.service";
import { DB } from "../db/db.module";
import { FinanceService } from "./finance.service";

const DEFAULT_CATEGORIES = [
  ["Admission Fee", "one_time"],
  ["Tuition Fee", "recurring"],
  ["Examination Fee", "recurring"],
  ["Registration Fee", "one_time"],
  ["Library Fee", "recurring"],
  ["Computer Lab Fee", "recurring"],
  ["Transportation Fee", "recurring"],
  ["Sports Fee", "recurring"],
  ["Hostel Fee", "recurring"],
  ["Miscellaneous Fee", "one_time"],
];

const DEFAULT_METHODS = [
  ["cash", "Cash"],
  ["bank", "Bank Transfer"],
  ["cheque", "Cheque"],
  ["wallet", "Digital Wallet"],
  ["online", "Online Payment"],
  ["other", "Other"],
];

function money(value: number) {
  return (Math.round(value * 100) / 100).toFixed(2);
}

function cents(value: string | number) {
  return Math.round(Number(value || 0) * 100);
}

function required(value: unknown, label: string) {
  if (typeof value !== "string" || value.trim().length === 0) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function monthKey(value: unknown) {
  const month = required(value, "Month");
  if (!/^\d{4}-\d{2}$/.test(month)) throw new BadRequestException("Choose a valid month");
  return month;
}

function today() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function thisMonth() {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function monthRange(month: string) {
  const [year, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(year, m, 0)).getUTCDate();
  return { from: `${month}-01`, to: `${month}-${String(last).padStart(2, "0")}` };
}

function addMonths(month: string, count: number) {
  const [year, m] = month.split("-").map(Number);
  const date = new Date(Date.UTC(year, m - 1 + count, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

@Injectable()
export class FeesService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly audit: AuditService,
    @Inject(forwardRef(() => FinanceService)) private readonly finance: FinanceService,
  ) {}

  async overview(tenantId: string, query: Record<string, string | undefined>) {
    const month = query.month ? monthKey(query.month) : thisMonth();
    const from = query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from) ? query.from : monthRange(month).from;
    const to = query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to) ? query.to : monthRange(month).to;
    const classId = query.classId || "";
    const invoices = await this.db
      .select({
        id: feeInvoices.id,
        studentId: feeInvoices.studentId,
        total: feeInvoices.total,
        discount: feeInvoices.discount,
        feeMonth: feeInvoices.feeMonth,
        dueDate: feeInvoices.dueDate,
        issuedOn: feeInvoices.issuedOn,
        status: feeInvoices.status,
        receiptNo: feeInvoices.receiptNo,
        classId: students.classId,
        name: students.name,
        registrationNo: students.registrationNo,
        className: classes.name,
      })
      .from(feeInvoices)
      .innerJoin(students, eq(students.id, feeInvoices.studentId))
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(feeInvoices.tenantId, tenantId), gte(feeInvoices.issuedOn, from), lte(feeInvoices.issuedOn, to), ne(feeInvoices.status, "cancelled")));
    const scoped = classId ? invoices.filter((row) => row.classId === classId) : invoices;
    const payments = await this.db
      .select({
        id: feePayments.id,
        studentId: feePayments.studentId,
        deposit: feePayments.deposit,
        method: feePayments.method,
        paidOn: feePayments.paidOn,
        receiptNo: feePayments.receiptNo,
        feeMonth: feePayments.feeMonth,
        status: feePayments.status,
        name: students.name,
        registrationNo: students.registrationNo,
        className: classes.name,
      })
      .from(feePayments)
      .innerJoin(students, eq(students.id, feePayments.studentId))
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(feePayments.tenantId, tenantId), gte(feePayments.paidOn, from), lte(feePayments.paidOn, to), eq(feePayments.status, "posted")));
    const payScoped = classId ? payments.filter((row) => scoped.some((inv) => inv.studentId === row.studentId) || true) : payments;
    const refunds = await this.db
      .select()
      .from(feeRefunds)
      .where(and(eq(feeRefunds.tenantId, tenantId), eq(feeRefunds.status, "approved")));
    const assigned = scoped.reduce((sum, row) => sum + cents(row.total), 0);
    const collected = payScoped.reduce((sum, row) => sum + cents(row.deposit), 0);
    const discounts = scoped.reduce((sum, row) => sum + cents(row.discount), 0);
    const refunded = refunds.reduce((sum, row) => sum + cents(row.amount), 0);
    const byStudent = new Map<string, { billed: number; paid: number; name: string; registrationNo: string; className: string; dueDate: string }>();
    for (const row of scoped) {
      const current = byStudent.get(row.studentId) ?? {
        billed: 0,
        paid: 0,
        name: row.name,
        registrationNo: row.registrationNo,
        className: row.className,
        dueDate: row.dueDate,
      };
      current.billed += cents(row.total);
      byStudent.set(row.studentId, current);
    }
    for (const row of payScoped) {
      const current = byStudent.get(row.studentId);
      if (current) current.paid += cents(row.deposit);
    }
    let outstanding = 0;
    let overdue = 0;
    let pendingStudents = 0;
    const outstandingStudents: Array<{ name: string; registrationNo: string; className: string; owing: string }> = [];
    const todayKey = today();
    for (const row of byStudent.values()) {
      const owing = Math.max(row.billed - row.paid, 0);
      if (owing > 0) {
        outstanding += owing;
        pendingStudents += 1;
        outstandingStudents.push({ name: row.name, registrationNo: row.registrationNo, className: row.className, owing: money(owing / 100) });
        if (row.dueDate < todayKey) overdue += owing;
      }
    }
    outstandingStudents.sort((a, b) => cents(b.owing) - cents(a.owing));
    const classMap = new Map<string, { collected: number; assigned: number }>();
    for (const row of scoped) {
      const current = classMap.get(row.className) ?? { collected: 0, assigned: 0 };
      current.assigned += cents(row.total);
      classMap.set(row.className, current);
    }
    for (const row of payScoped) {
      const current = classMap.get(row.className) ?? { collected: 0, assigned: 0 };
      current.collected += cents(row.deposit);
      classMap.set(row.className, current);
    }
    const methodMap = new Map<string, number>();
    for (const row of payScoped) methodMap.set(row.method || "cash", (methodMap.get(row.method || "cash") ?? 0) + cents(row.deposit));
    const dailyMap = new Map<string, number>();
    for (const row of payScoped) dailyMap.set(row.paidOn, (dailyMap.get(row.paidOn) ?? 0) + cents(row.deposit));
    const monthMap = new Map<string, number>();
    for (const row of payScoped) monthMap.set(row.feeMonth, (monthMap.get(row.feeMonth) ?? 0) + cents(row.deposit));
    const dues = scoped
      .filter((row) => row.dueDate >= todayKey && row.status !== "paid")
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 8)
      .map((row) => ({ name: row.name, registrationNo: row.registrationNo, dueDate: row.dueDate, total: row.total, invoice: row.receiptNo }));
    return {
      from,
      to,
      month,
      totals: {
        assigned: money(assigned / 100),
        collected: money(collected / 100),
        outstanding: money(outstanding / 100),
        overdue: money(overdue / 100),
        discounts: money(discounts / 100),
        refunds: money(refunded / 100),
        pendingStudents,
      },
      monthly: [...monthMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, amount]) => ({ date, amount: money(amount / 100) })),
      daily: [...dailyMap.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, amount]) => ({ date, amount: money(amount / 100) })),
      classes: [...classMap.entries()].map(([name, value]) => ({ name, collected: money(value.collected / 100), assigned: money(value.assigned / 100) })),
      methods: [...methodMap.entries()].map(([name, amount]) => ({ name, amount: money(amount / 100) })),
      recentPayments: payScoped.slice(-8).reverse().map((row) => ({
        id: row.id,
        name: row.name,
        registrationNo: row.registrationNo,
        amount: row.deposit,
        method: row.method,
        paidOn: row.paidOn,
        receiptNo: row.receiptNo,
      })),
      recentInvoices: scoped.slice(-8).reverse().map((row) => ({
        id: row.id,
        name: row.name,
        invoice: row.receiptNo,
        total: row.total,
        status: row.status,
        issuedOn: row.issuedOn,
      })),
      upcomingDues: dues,
      topOutstanding: outstandingStudents.slice(0, 8),
    };
  }

  async listCategories(tenantId: string) {
    await this.ensureDefaults(tenantId);
    const rows = await this.db.select().from(feeCategories).where(eq(feeCategories.tenantId, tenantId)).orderBy(asc(feeCategories.name));
    const links = await this.db.select().from(feeCategoryClasses);
    return rows.map((row) => ({ ...row, classIds: links.filter((link) => link.categoryId === row.id).map((link) => link.classId) }));
  }

  async saveCategory(tenantId: string, body: Record<string, unknown>, id?: string) {
    const name = required(body.name, "Name");
    const kind = body.kind === "one_time" ? "one_time" : "recurring";
    const description = typeof body.description === "string" ? body.description.trim() : "";
    const defaultAmount = money(Number(body.defaultAmount || 0));
    const active = body.active === false || body.active === "false" ? false : true;
    const classIds = Array.isArray(body.classIds) ? body.classIds.filter((item): item is string => typeof item === "string") : [];
    if (id) {
      const [row] = await this.db
        .update(feeCategories)
        .set({ name, kind, description, defaultAmount, active })
        .where(and(eq(feeCategories.id, id), eq(feeCategories.tenantId, tenantId)))
        .returning();
      if (!row) throw new NotFoundException("Category not found");
      await this.db.delete(feeCategoryClasses).where(eq(feeCategoryClasses.categoryId, id));
      if (classIds.length) await this.db.insert(feeCategoryClasses).values(classIds.map((classId) => ({ categoryId: id, classId })));
      return row;
    }
    try {
      const [row] = await this.db.insert(feeCategories).values({ tenantId, name, kind, description, defaultAmount, active }).returning();
      if (classIds.length) await this.db.insert(feeCategoryClasses).values(classIds.map((classId) => ({ categoryId: row.id, classId })));
      return row;
    } catch (error) {
      if (this.unique(error)) throw new ConflictException("A category with this name already exists.");
      throw error;
    }
  }

  async deleteCategory(tenantId: string, id: string) {
    const [used] = await this.db.select({ id: feeStructures.id }).from(feeStructures).where(and(eq(feeStructures.categoryId, id), eq(feeStructures.tenantId, tenantId))).limit(1);
    if (used) throw new ConflictException("This fees group is used on a fee type. Remove it from fee types first.");
    const [row] = await this.db.delete(feeCategories).where(and(eq(feeCategories.id, id), eq(feeCategories.tenantId, tenantId))).returning({ id: feeCategories.id });
    if (!row) throw new NotFoundException("Category not found");
    return { ok: true };
  }

  async listStructures(tenantId: string) {
    await this.ensureDefaults(tenantId);
    return this.db
      .select({
        id: feeStructures.id,
        name: feeStructures.name,
        description: feeStructures.description,
        categoryId: feeStructures.categoryId,
        categoryName: feeCategories.name,
        classId: feeStructures.classId,
        className: classes.name,
        amount: feeStructures.amount,
        frequency: feeStructures.frequency,
        dueDay: feeStructures.dueDay,
        lateFineType: feeStructures.lateFineType,
        lateFineValue: feeStructures.lateFineValue,
        graceDays: feeStructures.graceDays,
        installments: feeStructures.installments,
        billMonth: feeStructures.billMonth,
        active: feeStructures.active,
      })
      .from(feeStructures)
      .innerJoin(feeCategories, eq(feeCategories.id, feeStructures.categoryId))
      .leftJoin(classes, eq(classes.id, feeStructures.classId))
      .where(eq(feeStructures.tenantId, tenantId))
      .orderBy(asc(feeStructures.name));
  }

  async saveStructure(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = {
      name: required(body.name, "Name"),
      description: typeof body.description === "string" ? body.description.trim() : "",
      categoryId: required(body.categoryId, "Fees Group"),
      classId: typeof body.classId === "string" && body.classId ? body.classId : null,
      amount: money(Number(body.amount || 0)),
      frequency: this.frequency(body.frequency),
      dueDay: Math.min(28, Math.max(1, Number(body.dueDay || 10))),
      lateFineType: body.lateFineType === "percent" || body.lateFineType === "fixed" ? String(body.lateFineType) : "none",
      lateFineValue: money(Number(body.lateFineValue || 0)),
      graceDays: Math.max(0, Number(body.graceDays || 0)),
      installments: Boolean(body.installments),
      billMonth: typeof body.billMonth === "string" && body.billMonth ? monthKey(body.billMonth) : null,
      active: body.active === false || body.active === "false" ? false : true,
    };
    if (Number(values.amount) < 0) throw new BadRequestException("Amount must be zero or more");
    if (id) {
      const [row] = await this.db.update(feeStructures).set(values).where(and(eq(feeStructures.id, id), eq(feeStructures.tenantId, tenantId))).returning();
      if (!row) throw new NotFoundException("Fee structure not found");
      return row;
    }
    const [row] = await this.db.insert(feeStructures).values({ tenantId, ...values }).returning();
    return row;
  }

  async duplicateStructure(tenantId: string, id: string) {
    const [row] = await this.db.select().from(feeStructures).where(and(eq(feeStructures.id, id), eq(feeStructures.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Fee structure not found");
    const { id: _id, createdAt: _created, ...rest } = row;
    const [copy] = await this.db.insert(feeStructures).values({ ...rest, name: `${row.name} copy` }).returning();
    return copy;
  }

  async deleteStructure(tenantId: string, id: string) {
    const [row] = await this.db.delete(feeStructures).where(and(eq(feeStructures.id, id), eq(feeStructures.tenantId, tenantId))).returning({ id: feeStructures.id });
    if (!row) throw new NotFoundException("Fee structure not found");
    return { ok: true };
  }

  async settings(tenantId: string) {
    const row = await this.ensureSettings(tenantId);
    return {
      tenantId: row.tenantId,
      invoicePrefix: row.invoicePrefix,
      receiptPrefix: row.receiptPrefix,
      refundPrefix: row.refundPrefix,
      graceDays: row.graceDays,
      allowPartial: row.allowPartial,
      requireDiscountApproval: row.requireDiscountApproval,
      lateFeeEnabled: row.lateFeeEnabled,
      notifyParents: row.notifyParents,
      updatedAt: row.updatedAt,
    };
  }

  async invoicePrint(tenantId: string) {
    const row = await this.ensureSettings(tenantId);
    return this.normalizeInvoicePrint(row.invoicePrint);
  }

  async saveInvoicePrint(tenantId: string, body: Record<string, unknown>) {
    await this.ensureSettings(tenantId);
    const invoicePrint = this.normalizeInvoicePrint(body);
    const [row] = await this.db
      .update(feeSettings)
      .set({ invoicePrint, updatedAt: new Date() })
      .where(eq(feeSettings.tenantId, tenantId))
      .returning({ invoicePrint: feeSettings.invoicePrint });
    return this.normalizeInvoicePrint(row?.invoicePrint ?? invoicePrint);
  }

  async saveSettings(tenantId: string, body: Record<string, unknown>) {
    const current = await this.ensureSettings(tenantId);
    const [row] = await this.db
      .update(feeSettings)
      .set({
        invoicePrefix: typeof body.invoicePrefix === "string" && body.invoicePrefix.trim() ? body.invoicePrefix.trim().toUpperCase() : current.invoicePrefix,
        receiptPrefix: typeof body.receiptPrefix === "string" && body.receiptPrefix.trim() ? body.receiptPrefix.trim().toUpperCase() : current.receiptPrefix,
        refundPrefix: typeof body.refundPrefix === "string" && body.refundPrefix.trim() ? body.refundPrefix.trim().toUpperCase() : current.refundPrefix,
        graceDays: Number.isFinite(Number(body.graceDays)) ? Math.max(0, Number(body.graceDays)) : current.graceDays,
        allowPartial: body.allowPartial === false || body.allowPartial === "false" ? false : true,
        requireDiscountApproval: body.requireDiscountApproval === false || body.requireDiscountApproval === "false" ? false : true,
        lateFeeEnabled: body.lateFeeEnabled === false || body.lateFeeEnabled === "false" ? false : true,
        notifyParents: body.notifyParents === false || body.notifyParents === "false" ? false : true,
        updatedAt: new Date(),
      })
      .where(eq(feeSettings.tenantId, tenantId))
      .returning();
    return row;
  }

  async listMethods(tenantId: string) {
    await this.ensureDefaults(tenantId);
    return this.db.select().from(feeMethods).where(eq(feeMethods.tenantId, tenantId)).orderBy(asc(feeMethods.name));
  }

  async saveMethod(tenantId: string, body: Record<string, unknown>, id?: string) {
    const code = required(body.code, "Code").toLowerCase();
    const name = required(body.name, "Name");
    const instructions = typeof body.instructions === "string" ? body.instructions : "";
    const active = body.active === false || body.active === "false" ? false : true;
    if (id) {
      const [row] = await this.db.update(feeMethods).set({ code, name, instructions, active }).where(and(eq(feeMethods.id, id), eq(feeMethods.tenantId, tenantId))).returning();
      if (!row) throw new NotFoundException("Payment method not found");
      return row;
    }
    const [row] = await this.db.insert(feeMethods).values({ tenantId, code, name, instructions, active }).returning();
    return row;
  }

  async listBankPayments(user: AuthUser, query: Record<string, string | undefined>) {
    const from = query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from) ? query.from : "";
    const to = query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to) ? query.to : "";
    const classId = query.classId?.trim() || "";
    const sectionId = query.sectionId?.trim() || "";
    const status = query.status === "approved" || query.status === "rejected" || query.status === "pending" ? query.status : "";
    const linked = await linkedStudentIds(this.db, user);
    const scoped = user.role === "student" || user.role === "parent";
    if (scoped && linked.size === 0) return [];
    const rows = await this.db
      .select({
        id: feeBankPayments.id,
        studentId: feeBankPayments.studentId,
        studentName: students.name,
        className: classes.name,
        paidOn: feeBankPayments.paidOn,
        amount: feeBankPayments.amount,
        note: feeBankPayments.note,
        transactionRef: feeBankPayments.transactionRef,
        fileName: feeBankPayments.fileName,
        fileData: feeBankPayments.fileData,
        status: feeBankPayments.status,
      })
      .from(feeBankPayments)
      .innerJoin(students, eq(students.id, feeBankPayments.studentId))
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(
        and(
          eq(feeBankPayments.tenantId, user.tenantId),
          ...(from ? [gte(feeBankPayments.paidOn, from)] : []),
          ...(to ? [lte(feeBankPayments.paidOn, to)] : []),
          ...(classId ? [eq(students.classId, classId)] : []),
          ...(sectionId ? [eq(students.sectionId, sectionId)] : []),
          ...(status ? [eq(feeBankPayments.status, status)] : []),
          ...(scoped ? [inArray(feeBankPayments.studentId, [...linked])] : []),
        ),
      )
      .orderBy(desc(feeBankPayments.paidOn), asc(students.name));
    return rows.map(({ fileData, ...row }) => ({ ...row, hasFile: Boolean(fileData) }));
  }

  async getBankPayment(user: AuthUser, id: string) {
    const [row] = await this.db
      .select({
        id: feeBankPayments.id,
        studentId: feeBankPayments.studentId,
        studentName: students.name,
        className: classes.name,
        paidOn: feeBankPayments.paidOn,
        amount: feeBankPayments.amount,
        note: feeBankPayments.note,
        transactionRef: feeBankPayments.transactionRef,
        fileName: feeBankPayments.fileName,
        fileData: feeBankPayments.fileData,
        status: feeBankPayments.status,
      })
      .from(feeBankPayments)
      .innerJoin(students, eq(students.id, feeBankPayments.studentId))
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(feeBankPayments.id, id), eq(feeBankPayments.tenantId, user.tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Bank payment not found");
    const linked = await linkedStudentIds(this.db, user);
    if ((user.role === "student" || user.role === "parent") && !linked.has(row.studentId)) {
      throw new NotFoundException("Bank payment not found");
    }
    return { ...row, hasFile: Boolean(row.fileData) };
  }

  async createBankPayment(user: AuthUser, body: Record<string, unknown>) {
    const studentId = required(body.studentId, "Student");
    const linked = await linkedStudentIds(this.db, user);
    if ((user.role === "student" || user.role === "parent") && !linked.has(studentId)) {
      throw new BadRequestException("Choose one of your linked students.");
    }
    const [person] = await this.db
      .select({ id: students.id })
      .from(students)
      .where(and(eq(students.id, studentId), eq(students.tenantId, user.tenantId)))
      .limit(1);
    if (!person) throw new NotFoundException("Student not found");
    const amount = money(Number(body.amount || 0));
    if (Number(amount) <= 0) throw new BadRequestException("Amount must be greater than zero");
    const paidOn = typeof body.paidOn === "string" && /^\d{4}-\d{2}-\d{2}$/.test(body.paidOn) ? body.paidOn : "";
    if (!paidOn) throw new BadRequestException("Date is required.");
    const fileData = typeof body.fileData === "string" ? body.fileData.trim() : "";
    if (fileData && fileData.length > 700_000) throw new BadRequestException("Slip must be 500 KB or smaller.");
    const [row] = await this.db
      .insert(feeBankPayments)
      .values({
        tenantId: user.tenantId,
        studentId,
        paidOn,
        amount,
        note: typeof body.note === "string" ? body.note.trim() : "",
        transactionRef: typeof body.transactionRef === "string" ? body.transactionRef.trim() : "",
        fileName: typeof body.fileName === "string" ? body.fileName.trim() : "",
        fileData,
        status: "pending",
      })
      .returning();
    return { ...row, fileData: undefined, hasFile: Boolean(fileData) };
  }

  async decideBankPayment(tenantId: string, id: string, body: Record<string, unknown>, actor: AuthUser) {
    const status = body.status === "approved" ? "approved" : body.status === "rejected" ? "rejected" : "";
    if (!status) throw new BadRequestException("Choose Approve or Reject.");
    const [row] = await this.db.select().from(feeBankPayments).where(and(eq(feeBankPayments.id, id), eq(feeBankPayments.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Bank payment not found");
    if (row.status !== "pending") throw new ConflictException("This bank payment is already decided.");
    if (status === "approved") {
      const [person] = await this.db
        .select({ registrationNo: students.registrationNo })
        .from(students)
        .where(and(eq(students.id, row.studentId), eq(students.tenantId, tenantId)))
        .limit(1);
      if (person) {
        const month = row.paidOn.slice(0, 7);
        const preview = await this.finance.feePreview(tenantId, person.registrationNo, month);
        const deposit = Math.min(Number(row.amount), Number(preview.total));
        if (deposit > 0) {
          await this.finance.collectFee(
            tenantId,
            {
              registration: person.registrationNo,
              month,
              date: row.paidOn,
              deposit: String(deposit),
              method: "bank",
              reference: row.transactionRef,
              remarks: row.note,
            },
            actor,
          );
        }
      }
    }
    const [updated] = await this.db
      .update(feeBankPayments)
      .set({ status, decidedBy: actor.id, decidedAt: new Date() })
      .where(eq(feeBankPayments.id, id))
      .returning();
    return { ...updated, fileData: undefined, hasFile: Boolean(updated.fileData) };
  }

  async listInstallments(tenantId: string) {
    return this.db
      .select({
        id: feeInstallmentPlans.id,
        name: feeInstallmentPlans.name,
        classId: feeInstallmentPlans.classId,
        className: classes.name,
        splits: feeInstallmentPlans.splits,
        dueDay: feeInstallmentPlans.dueDay,
        active: feeInstallmentPlans.active,
      })
      .from(feeInstallmentPlans)
      .leftJoin(classes, eq(classes.id, feeInstallmentPlans.classId))
      .where(eq(feeInstallmentPlans.tenantId, tenantId))
      .orderBy(asc(feeInstallmentPlans.name));
  }

  async saveInstallment(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = {
      name: required(body.name, "Plan name"),
      classId: typeof body.classId === "string" && body.classId ? body.classId : null,
      splits: Math.min(12, Math.max(1, Number(body.splits || 12))),
      dueDay: Math.min(28, Math.max(1, Number(body.dueDay || 10))),
      active: body.active === false || body.active === "false" ? false : true,
    };
    if (id) {
      const [row] = await this.db.update(feeInstallmentPlans).set(values).where(and(eq(feeInstallmentPlans.id, id), eq(feeInstallmentPlans.tenantId, tenantId))).returning();
      if (!row) throw new NotFoundException("Installment plan not found");
      return row;
    }
    const [row] = await this.db.insert(feeInstallmentPlans).values({ tenantId, ...values }).returning();
    return row;
  }

  installmentSchedule(startMonth: string, splits: number, dueDay: number) {
    const month = monthKey(startMonth);
    const lines = [];
    for (let index = 0; index < splits; index++) {
      const stamp = addMonths(month, index);
      lines.push({
        name: `Installment ${index + 1}`,
        month: stamp,
        dueDate: `${stamp}-${String(dueDay).padStart(2, "0")}`,
      });
    }
    return lines;
  }

  async history(tenantId: string, query: Record<string, string | undefined>) {
    const from = query.from && /^\d{4}-\d{2}-\d{2}$/.test(query.from) ? query.from : `${thisMonth()}-01`;
    const to = query.to && /^\d{4}-\d{2}-\d{2}$/.test(query.to) ? query.to : today();
    const rows = await this.db
      .select({
        id: feePayments.id,
        receiptNo: feePayments.receiptNo,
        reference: feePayments.reference,
        name: students.name,
        registrationNo: students.registrationNo,
        className: classes.name,
        feeMonth: feePayments.feeMonth,
        deposit: feePayments.deposit,
        method: feePayments.method,
        paidOn: feePayments.paidOn,
        status: feePayments.status,
        remarks: feePayments.remarks,
        invoiceId: feePayments.invoiceId,
      })
      .from(feePayments)
      .innerJoin(students, eq(students.id, feePayments.studentId))
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(feePayments.tenantId, tenantId), gte(feePayments.paidOn, from), lte(feePayments.paidOn, to)))
      .orderBy(desc(feePayments.paidOn), desc(feePayments.createdAt));
    const invoices = await this.db.select({ id: feeInvoices.id, receiptNo: feeInvoices.receiptNo }).from(feeInvoices).where(eq(feeInvoices.tenantId, tenantId));
    const byId = new Map(invoices.map((row) => [row.id, row.receiptNo]));
    const method = query.method || "";
    const className = query.className || "";
    const search = (query.q || "").toLowerCase();
    return rows
      .filter((row) => (!method || row.method === method) && (!className || row.className === className))
      .filter((row) => !search || `${row.name} ${row.registrationNo} ${row.receiptNo ?? ""}`.toLowerCase().includes(search))
      .map((row) => ({ ...row, invoiceNo: row.invoiceId ? byId.get(row.invoiceId) ?? "" : "" }));
  }

  async listDiscounts(tenantId: string) {
    return this.db
      .select({
        id: feeDiscounts.id,
        studentId: feeDiscounts.studentId,
        name: students.name,
        registrationNo: students.registrationNo,
        className: classes.name,
        kind: feeDiscounts.kind,
        mode: feeDiscounts.mode,
        value: feeDiscounts.value,
        fromMonth: feeDiscounts.fromMonth,
        toMonth: feeDiscounts.toMonth,
        reason: feeDiscounts.reason,
        status: feeDiscounts.status,
      })
      .from(feeDiscounts)
      .innerJoin(students, eq(students.id, feeDiscounts.studentId))
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(eq(feeDiscounts.tenantId, tenantId))
      .orderBy(desc(feeDiscounts.createdAt));
  }

  async saveDiscount(tenantId: string, body: Record<string, unknown>, actor: Actor) {
    const settings = await this.ensureSettings(tenantId);
    const mode = body.mode === "fixed" || body.mode === "waiver" ? String(body.mode) : "percent";
    const value = money(Number(body.value || 0));
    if (mode !== "waiver" && Number(value) <= 0) throw new BadRequestException("Discount must be greater than zero");
    if (mode === "percent" && Number(value) > 100) throw new BadRequestException("Percent discount cannot exceed 100");
    const status = settings.requireDiscountApproval ? "pending" : "approved";
    const [row] = await this.db
      .insert(feeDiscounts)
      .values({
        tenantId,
        studentId: required(body.studentId, "Student"),
        kind: required(body.kind, "Discount type"),
        mode,
        value: mode === "waiver" ? "0" : value,
        categoryId: typeof body.categoryId === "string" && body.categoryId ? body.categoryId : null,
        fromMonth: monthKey(body.fromMonth),
        toMonth: monthKey(body.toMonth),
        reason: typeof body.reason === "string" ? body.reason : "",
        status,
        approvedBy: status === "approved" ? actor.id : null,
      })
      .returning();
    if (status === "approved") await this.applyStudentDiscount(tenantId, row);
    await this.audit.record(tenantId, actor, "fee_discount", `Discount ${status} for student ${row.studentId}.`);
    return row;
  }

  async decideDiscount(tenantId: string, id: string, action: "approved" | "rejected", actor: Actor) {
    const [row] = await this.db.select().from(feeDiscounts).where(and(eq(feeDiscounts.id, id), eq(feeDiscounts.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Discount not found");
    if (row.status !== "pending") throw new ConflictException("This discount is already decided.");
    const [updated] = await this.db.update(feeDiscounts).set({ status: action, approvedBy: actor.id }).where(eq(feeDiscounts.id, id)).returning();
    if (action === "approved") await this.applyStudentDiscount(tenantId, updated);
    await this.audit.record(tenantId, actor, "fee_discount", `Discount ${action}.`);
    return updated;
  }

  async listRefunds(tenantId: string) {
    return this.db
      .select({
        id: feeRefunds.id,
        paymentId: feeRefunds.paymentId,
        amount: feeRefunds.amount,
        reason: feeRefunds.reason,
        method: feeRefunds.method,
        reference: feeRefunds.reference,
        status: feeRefunds.status,
        receiptNo: feeRefunds.receiptNo,
        createdAt: feeRefunds.createdAt,
        name: students.name,
        registrationNo: students.registrationNo,
        paid: feePayments.deposit,
      })
      .from(feeRefunds)
      .innerJoin(feePayments, eq(feePayments.id, feeRefunds.paymentId))
      .innerJoin(students, eq(students.id, feePayments.studentId))
      .where(eq(feeRefunds.tenantId, tenantId))
      .orderBy(desc(feeRefunds.createdAt));
  }

  async requestRefund(tenantId: string, body: Record<string, unknown>, actor: Actor) {
    const paymentId = required(body.paymentId, "Payment");
    const [payment] = await this.db.select().from(feePayments).where(and(eq(feePayments.id, paymentId), eq(feePayments.tenantId, tenantId))).limit(1);
    if (!payment) throw new NotFoundException("Payment not found");
    if (payment.status !== "posted") throw new ConflictException("Only posted payments can be refunded.");
    const amountValue = money(Number(body.amount || 0));
    if (Number(amountValue) <= 0) throw new BadRequestException("Refund amount must be greater than zero");
    const existing = await this.db.select({ amount: feeRefunds.amount }).from(feeRefunds).where(and(eq(feeRefunds.paymentId, paymentId), inArray(feeRefunds.status, ["pending", "approved"])));
    const already = existing.reduce((sum, row) => sum + cents(row.amount), 0);
    if (already + cents(amountValue) > cents(payment.deposit)) throw new BadRequestException("Refund cannot exceed the paid amount.");
    const settings = await this.ensureSettings(tenantId);
    const [row] = await this.db
      .insert(feeRefunds)
      .values({
        tenantId,
        paymentId,
        amount: amountValue,
        reason: required(body.reason, "Reason"),
        method: typeof body.method === "string" && body.method ? body.method : "cash",
        reference: typeof body.reference === "string" ? body.reference : "",
        status: "pending",
        receiptNo: `${settings.refundPrefix}-${randomBytes(4).toString("hex").toUpperCase()}`,
      })
      .returning();
    await this.audit.record(tenantId, actor, "fee_refund", `Refund requested ${amountValue}.`);
    return row;
  }

  async decideRefund(tenantId: string, id: string, action: "approved" | "rejected", actor: Actor) {
    const [row] = await this.db.select().from(feeRefunds).where(and(eq(feeRefunds.id, id), eq(feeRefunds.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Refund not found");
    if (row.status !== "pending") throw new ConflictException("This refund is already decided.");
    if (action === "rejected") {
      const [updated] = await this.db.update(feeRefunds).set({ status: "rejected", approvedBy: actor.id }).where(eq(feeRefunds.id, id)).returning();
      await this.audit.record(tenantId, actor, "fee_refund", "Refund rejected.");
      return updated;
    }
    const [payment] = await this.db.select().from(feePayments).where(eq(feePayments.id, row.paymentId)).limit(1);
    if (!payment) throw new NotFoundException("Payment not found");
    const head = await this.ensureHead(tenantId, "Fee refund", "expense");
    await this.db.transaction(async (tx) => {
      await tx.insert(statementEntries).values({
        tenantId,
        headId: head.id,
        entryDate: today(),
        description: `Fee refund ${row.receiptNo}`,
        income: "0.00",
        expense: row.amount,
        source: "fee",
        origin: "fee_refund",
        reference: row.receiptNo,
      });
      await tx.update(feeRefunds).set({ status: "approved", approvedBy: actor.id }).where(eq(feeRefunds.id, id));
    });
    await this.audit.record(tenantId, actor, "fee_refund", `Refund approved ${row.amount}.`);
    return { ...row, status: "approved" };
  }

  async cancelInvoice(tenantId: string, id: string, actor: Actor) {
    const [invoice] = await this.db.select().from(feeInvoices).where(and(eq(feeInvoices.id, id), eq(feeInvoices.tenantId, tenantId))).limit(1);
    if (!invoice) throw new NotFoundException("Invoice not found");
    if (invoice.status === "cancelled") throw new ConflictException("Invoice is already cancelled.");
    const [paid] = await this.db
      .select({ deposit: sql<string>`coalesce(sum(${feePayments.deposit}), 0)` })
      .from(feePayments)
      .where(and(eq(feePayments.invoiceId, id), eq(feePayments.status, "posted")));
    if (Number(paid?.deposit ?? 0) > 0) throw new ConflictException("Paid invoices cannot be cancelled. Reverse the payments first.");
    const [row] = await this.db
      .update(feeInvoices)
      .set({ status: "cancelled", cancelledAt: new Date(), cancelledBy: actor.id })
      .where(eq(feeInvoices.id, id))
      .returning();
    await this.audit.record(tenantId, actor, "fee_invoice", `Invoice ${invoice.receiptNo} cancelled.`);
    return row;
  }

  async reports(tenantId: string, query: Record<string, string | undefined>) {
    const month = query.month ? monthKey(query.month) : thisMonth();
    const history = await this.history(tenantId, { from: monthRange(month).from, to: monthRange(month).to, ...query });
    const overview = await this.overview(tenantId, { month, classId: query.classId });
    const discounts = await this.listDiscounts(tenantId);
    const refunds = await this.listRefunds(tenantId);
    const methods = new Map<string, number>();
    for (const row of history.filter((item) => item.status === "posted")) methods.set(row.method, (methods.get(row.method) ?? 0) + cents(row.deposit));
    return {
      month,
      overview,
      daily: overview.daily,
      monthly: overview.monthly,
      classes: overview.classes,
      history,
      discounts: discounts.filter((row) => row.status === "approved" && row.fromMonth <= month && row.toMonth >= month),
      refunds: refunds.filter((row) => row.status === "approved"),
      methods: [...methods.entries()].map(([name, amount]) => ({ name, amount: money(amount / 100) })),
      outstanding: overview.topOutstanding,
    };
  }

  async portal(user: AuthUser) {
    const ids = [...(await linkedStudentIds(this.db, user))];
    if (!ids.length) return { students: [] };
    const people = await this.db
      .select({ id: students.id, name: students.name, registrationNo: students.registrationNo, className: classes.name })
      .from(students)
      .innerJoin(classes, eq(classes.id, students.classId))
      .where(and(eq(students.tenantId, user.tenantId), inArray(students.id, ids)));
    const invoices = await this.db
      .select()
      .from(feeInvoices)
      .where(and(eq(feeInvoices.tenantId, user.tenantId), inArray(feeInvoices.studentId, ids), ne(feeInvoices.status, "cancelled")));
    const payments = await this.db
      .select()
      .from(feePayments)
      .where(and(eq(feePayments.tenantId, user.tenantId), inArray(feePayments.studentId, ids), eq(feePayments.status, "posted")));
    const discounts = await this.db.select().from(feeDiscounts).where(and(eq(feeDiscounts.tenantId, user.tenantId), inArray(feeDiscounts.studentId, ids), eq(feeDiscounts.status, "approved")));
    return {
      students: people.map((person) => {
        const bills = invoices.filter((row) => row.studentId === person.id);
        const paid = payments.filter((row) => row.studentId === person.id);
        const billed = bills.reduce((sum, row) => sum + cents(row.total), 0);
        const received = paid.reduce((sum, row) => sum + cents(row.deposit), 0);
        return {
          ...person,
          outstanding: money(Math.max(billed - received, 0) / 100),
          invoices: bills.map((row) => ({
            invoiceNo: row.receiptNo,
            month: row.feeMonth,
            total: row.total,
            dueDate: row.dueDate,
            status: row.status,
          })),
          payments: paid.map((row) => ({
            receiptNo: row.receiptNo,
            month: row.feeMonth,
            amount: row.deposit,
            paidOn: row.paidOn,
            method: row.method,
          })),
          discounts: discounts.filter((row) => row.studentId === person.id),
        };
      }),
    };
  }

  async nextReceipt(tenantId: string) {
    const settings = await this.ensureSettings(tenantId);
    return `${settings.receiptPrefix}-${randomBytes(4).toString("hex").toUpperCase()}`;
  }

  structureApplies(frequency: string, billMonth: string | null, month: string) {
    if (billMonth && billMonth !== month) return false;
    if (frequency === "one_time") return !billMonth || billMonth === month;
    if (frequency === "yearly") return month.endsWith("-01") || billMonth === month;
    if (frequency === "half_yearly") return month.endsWith("-01") || month.endsWith("-07");
    if (frequency === "quarterly") return ["-01", "-04", "-07", "-10"].some((part) => month.endsWith(part));
    return true;
  }

  async extraStructures(tenantId: string, classId: string, month: string) {
    const rows = await this.db
      .select({
        id: feeStructures.id,
        name: feeStructures.name,
        amount: feeStructures.amount,
        frequency: feeStructures.frequency,
        billMonth: feeStructures.billMonth,
        classId: feeStructures.classId,
        categoryId: feeStructures.categoryId,
      })
      .from(feeStructures)
      .where(and(eq(feeStructures.tenantId, tenantId), eq(feeStructures.active, true)));
    return rows.filter(
      (row) => Number(row.amount) > 0 && (!row.classId || row.classId === classId) && this.structureApplies(row.frequency, row.billMonth, month),
    );
  }

  private async applyStudentDiscount(tenantId: string, row: typeof feeDiscounts.$inferSelect) {
    if (row.mode === "percent") {
      await this.db.update(students).set({ discountType: "percent", discountPercent: row.value, discountReason: row.reason }).where(and(eq(students.id, row.studentId), eq(students.tenantId, tenantId)));
      return;
    }
    await this.db.update(students).set({ discountType: "fixed", discountAmount: row.mode === "waiver" ? "0" : row.value, discountReason: row.reason }).where(and(eq(students.id, row.studentId), eq(students.tenantId, tenantId)));
  }

  private async ensureDefaults(tenantId: string) {
    await this.ensureSettings(tenantId);
    const [existing] = await this.db.select({ id: feeCategories.id }).from(feeCategories).where(eq(feeCategories.tenantId, tenantId)).limit(1);
    if (!existing) {
      await this.db.insert(feeCategories).values(DEFAULT_CATEGORIES.map(([name, kind]) => ({ tenantId, name, kind, description: "", defaultAmount: "0" })));
    }
    const [method] = await this.db.select({ id: feeMethods.id }).from(feeMethods).where(eq(feeMethods.tenantId, tenantId)).limit(1);
    if (!method) {
      await this.db.insert(feeMethods).values(DEFAULT_METHODS.map(([code, name]) => ({ tenantId, code, name, instructions: "" })));
    }
  }

  private async ensureSettings(tenantId: string) {
    const [row] = await this.db.select().from(feeSettings).where(eq(feeSettings.tenantId, tenantId)).limit(1);
    if (row) return row;
    const [created] = await this.db.insert(feeSettings).values({ tenantId }).returning();
    return created;
  }

  private async ensureHead(tenantId: string, name: string, type: "income" | "expense") {
    const [head] = await this.db.select().from(accountHeads).where(and(eq(accountHeads.tenantId, tenantId), eq(accountHeads.name, name))).limit(1);
    if (head) return head;
    const [max] = await this.db.select({ n: sql<number>`coalesce(max(${accountHeads.serial}), 0)` }).from(accountHeads).where(eq(accountHeads.tenantId, tenantId));
    const [created] = await this.db.insert(accountHeads).values({ tenantId, name, type, serial: Number(max?.n ?? 0) + 1 }).returning();
    return created;
  }

  private frequency(value: unknown) {
    const allowed = ["one_time", "monthly", "quarterly", "half_yearly", "yearly"];
    const raw = typeof value === "string" ? value : "monthly";
    return allowed.includes(raw) ? raw : "monthly";
  }

  private normalizeInvoicePrint(raw: unknown): FeeInvoicePrint {
    const body = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
    const text = (key: string, fallback: string) => {
      const value = body[key];
      return typeof value === "string" && value.trim() ? value.trim() : fallback;
    };
    const flag = (key: string, fallback: boolean) => {
      const value = body[key];
      return typeof value === "boolean" ? value : fallback;
    };
    return {
      invoiceType: body.invoiceType === "invoice" ? "invoice" : "slip",
      showParent: flag("showParent", defaultFeeInvoicePrint.showParent),
      showCashier: flag("showCashier", defaultFeeInvoicePrint.showCashier),
      showOffice: flag("showOffice", defaultFeeInvoicePrint.showOffice),
      signatureParent: text("signatureParent", defaultFeeInvoicePrint.signatureParent),
      signatureCashier: text("signatureCashier", defaultFeeInvoicePrint.signatureCashier),
      signatureOfficer: text("signatureOfficer", defaultFeeInvoicePrint.signatureOfficer),
      showSignatureParent: flag("showSignatureParent", defaultFeeInvoicePrint.showSignatureParent),
      showSignatureCashier: flag("showSignatureCashier", defaultFeeInvoicePrint.showSignatureCashier),
      showSignatureOfficer: flag("showSignatureOfficer", defaultFeeInvoicePrint.showSignatureOfficer),
      copyParent: text("copyParent", defaultFeeInvoicePrint.copyParent),
      copyOffice: text("copyOffice", defaultFeeInvoicePrint.copyOffice),
      copyCashier: text("copyCashier", defaultFeeInvoicePrint.copyCashier),
    };
  }

  private unique(error: unknown) {
    const constraint = (error as { cause?: { constraint?: string }; constraint?: string }).cause?.constraint ?? (error as { constraint?: string }).constraint;
    return Boolean(constraint);
  }
}
