import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { nepalMobile, nepalMobileRequired } from "../common/phone";
import { personName, setupLabel } from "../common/person-name";
import { academicSections, admissionQueries, classSectionAssignments, classes, employees, officeAdminSetups, officeComplaints, officeContents, officeContentTypes, officeIdCardPrints, officeIdCards, officePhoneCalls, officePostalDispatch, officePostalReceive, officeSharedContents, officeVideos, visitorBook, type Database } from "@nepatronix/db";
import { and, asc, desc, eq, gte, lte, sql } from "drizzle-orm";
import { DB } from "../db/db.module";

const STATUSES = ["open", "in_progress", "admitted", "closed"] as const;

function required(value: unknown, label: string) {
  if (typeof value !== "string" || value.trim().length === 0) {
    throw new BadRequestException(`${label} is required`);
  }
  return value.trim();
}

function optional(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function dateValue(value: unknown, label: string) {
  const raw = required(value, label);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new BadRequestException(`${label} must be a date.`);
  return raw;
}

function childCount(value: unknown) {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1 || n > 20) throw new BadRequestException("Number of child must be between 1 and 20.");
  return n;
}

function visitorIdNumber(value: unknown) {
  const raw = required(value, "ID").toUpperCase().replace(/\s/g, "");
  if (!/^[A-Z0-9-]{6,20}$/.test(raw) || (raw.match(/\d/g) ?? []).length < 4) {
    throw new BadRequestException(
      "ID must be 6–20 letters, digits, and hyphens, with at least 4 digits (citizenship, national ID, or passport). Example: 12-01-75-12345.",
    );
  }
  return raw;
}

@Injectable()
export class OfficeService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async listQueries(
    tenantId: string,
    query: { from?: string; to?: string; source?: string; status?: string; q?: string },
  ) {
    const filters = [eq(admissionQueries.tenantId, tenantId)];
    if (query.from) filters.push(gte(admissionQueries.queryDate, query.from));
    if (query.to) filters.push(lte(admissionQueries.queryDate, query.to));
    if (query.source) filters.push(eq(admissionQueries.source, query.source));
    if (query.status) filters.push(eq(admissionQueries.status, query.status));
    if (query.q?.trim()) {
      const needle = `%${query.q.trim().toLowerCase()}%`;
      filters.push(
        sql`(lower(${admissionQueries.name}) like ${needle} or coalesce(lower(${admissionQueries.phone}), '') like ${needle} or lower(${admissionQueries.source}) like ${needle})`,
      );
    }
    const rows = await this.db
      .select({
        id: admissionQueries.id,
        name: admissionQueries.name,
        phone: admissionQueries.phone,
        email: admissionQueries.email,
        address: admissionQueries.address,
        description: admissionQueries.description,
        queryDate: admissionQueries.queryDate,
        nextFollowUpDate: admissionQueries.nextFollowUpDate,
        lastFollowUpDate: admissionQueries.lastFollowUpDate,
        assignedEmployeeId: admissionQueries.assignedEmployeeId,
        assignedName: employees.name,
        reference: admissionQueries.reference,
        source: admissionQueries.source,
        classId: admissionQueries.classId,
        className: admissionQueries.className,
        childCount: admissionQueries.childCount,
        status: admissionQueries.status,
      })
      .from(admissionQueries)
      .leftJoin(employees, eq(employees.id, admissionQueries.assignedEmployeeId))
      .where(and(...filters))
      .orderBy(desc(admissionQueries.queryDate), desc(admissionQueries.createdAt));
    return rows;
  }

  async createQuery(tenantId: string, body: Record<string, unknown>) {
    const payload = await this.payload(tenantId, body);
    const [row] = await this.db
      .insert(admissionQueries)
      .values({
        tenantId,
        ...payload,
        lastFollowUpDate: payload.queryDate,
      })
      .returning({ id: admissionQueries.id });
    const rows = await this.listQueries(tenantId, {});
    return rows.find((item) => item.id === row.id) ?? { id: row.id, ...payload };
  }

  async updateQuery(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireQuery(tenantId, id);
    const payload = await this.payload(tenantId, body);
    const status = typeof body.status === "string" && STATUSES.includes(body.status as (typeof STATUSES)[number]) ? body.status : undefined;
    await this.db
      .update(admissionQueries)
      .set({ ...payload, ...(status ? { status } : {}), updatedAt: new Date() })
      .where(and(eq(admissionQueries.id, id), eq(admissionQueries.tenantId, tenantId)));
    const rows = await this.listQueries(tenantId, {});
    return rows.find((row) => row.id === id) ?? payload;
  }

  async followUp(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireQuery(tenantId, id);
    const nextFollowUpDate = dateValue(body.nextFollowUpDate, "Next follow up date");
    const today = new Date();
    const lastFollowUpDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    await this.db
      .update(admissionQueries)
      .set({ lastFollowUpDate, nextFollowUpDate, status: "in_progress", updatedAt: new Date() })
      .where(and(eq(admissionQueries.id, id), eq(admissionQueries.tenantId, tenantId)));
    const rows = await this.listQueries(tenantId, {});
    return rows.find((row) => row.id === id);
  }

  async deleteQuery(tenantId: string, id: string) {
    await this.requireQuery(tenantId, id);
    await this.db.delete(admissionQueries).where(and(eq(admissionQueries.id, id), eq(admissionQueries.tenantId, tenantId)));
    return { ok: true };
  }

  private async requireQuery(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: admissionQueries.id })
      .from(admissionQueries)
      .where(and(eq(admissionQueries.id, id), eq(admissionQueries.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Admission query not found.");
  }

  private async payload(tenantId: string, body: Record<string, unknown>) {
    const name = required(body.name, "Name");
    if (!/^[A-Za-z][A-Za-z .'-]*$/.test(name)) throw new BadRequestException("Name should use letters only.");
    const assignedEmployeeId = required(body.assignedEmployeeId, "Assigned");
    const [staff] = await this.db
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.id, assignedEmployeeId), eq(employees.tenantId, tenantId)))
      .limit(1);
    if (!staff) throw new BadRequestException("Assigned staff was not found.");
    const classId = required(body.classId, "Class");
    const [room] = await this.db
      .select({ id: classes.id, name: classes.name })
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.tenantId, tenantId)))
      .limit(1);
    if (!room) throw new BadRequestException("Class was not found.");
    return {
      name,
      phone: nepalMobile(body.phone),
      email: optional(body.email),
      address: optional(body.address),
      description: optional(body.description),
      queryDate: dateValue(body.queryDate ?? body.dateFrom, "Date from"),
      nextFollowUpDate: dateValue(body.nextFollowUpDate, "Next follow up date"),
      assignedEmployeeId,
      reference: required(body.reference, "Reference"),
      source: required(body.source, "Source"),
      classId: room.id,
      className: room.name,
      childCount: childCount(body.childCount ?? 1),
      ...(body.status ? { status: queryStatus(body.status) } : {}),
    };
  }

  async listVisitors(tenantId: string, q?: string) {
    const filters = [eq(visitorBook.tenantId, tenantId)];
    if (q?.trim()) {
      const needle = `%${q.trim().toLowerCase()}%`;
      filters.push(
        sql`(lower(${visitorBook.name}) like ${needle} or lower(${visitorBook.purpose}) like ${needle} or coalesce(lower(${visitorBook.phone}), '') like ${needle})`,
      );
    }
    return this.db
      .select({
        id: visitorBook.id,
        purpose: visitorBook.purpose,
        name: visitorBook.name,
        phone: visitorBook.phone,
        idNumber: visitorBook.idNumber,
        personCount: visitorBook.personCount,
        visitDate: visitorBook.visitDate,
        inTime: visitorBook.inTime,
        outTime: visitorBook.outTime,
        fileName: visitorBook.fileName,
        createdByName: visitorBook.createdByName,
      })
      .from(visitorBook)
      .where(and(...filters))
      .orderBy(desc(visitorBook.visitDate), desc(visitorBook.createdAt));
  }

  async createVisitor(tenantId: string, body: Record<string, unknown>, actor: { id: string; name: string }) {
    const payload = await this.visitorPayload(tenantId, body);
    const [row] = await this.db
      .insert(visitorBook)
      .values({
        tenantId,
        ...payload,
        createdById: actor.id,
        createdByName: actor.name,
      })
      .returning({ id: visitorBook.id });
    const rows = await this.listVisitors(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updateVisitor(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireVisitor(tenantId, id);
    const payload = await this.visitorPayload(tenantId, body);
    await this.db
      .update(visitorBook)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(visitorBook.id, id), eq(visitorBook.tenantId, tenantId)));
    const rows = await this.listVisitors(tenantId);
    return rows.find((item) => item.id === id);
  }

  async visitorFile(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ fileName: visitorBook.fileName, fileData: visitorBook.fileData })
      .from(visitorBook)
      .where(and(eq(visitorBook.id, id), eq(visitorBook.tenantId, tenantId)))
      .limit(1);
    if (!row?.fileData) throw new NotFoundException("This visitor has no file.");
    return row;
  }

  async deleteVisitor(tenantId: string, id: string) {
    await this.requireVisitor(tenantId, id);
    await this.db.delete(visitorBook).where(and(eq(visitorBook.id, id), eq(visitorBook.tenantId, tenantId)));
    return { ok: true };
  }

  private async requireVisitor(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: visitorBook.id })
      .from(visitorBook)
      .where(and(eq(visitorBook.id, id), eq(visitorBook.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Visitor not found.");
  }

  private async visitorPayload(tenantId: string, body: Record<string, unknown>) {
    const personCount = Number(body.personCount);
    if (!Number.isInteger(personCount) || personCount < 1 || personCount > 200) {
      throw new BadRequestException("No of person must be a whole number.");
    }
    const inTime = required(body.inTime, "In time");
    const outTime = required(body.outTime, "Out time");
    if (!/^\d{2}:\d{2}/.test(inTime) || !/^\d{2}:\d{2}/.test(outTime)) {
      throw new BadRequestException("In time and out time must be times.");
    }
    const fileName = optional(body.fileName);
    const fileData = optional(body.fileData);
    if (fileData && fileData.length > 600_000) throw new BadRequestException("File is too large.");
    const purpose = required(body.purpose, "Purpose");
    await this.assertSetupValue(tenantId, "Purpose", purpose);
    return {
      purpose,
      name: required(body.name, "Name"),
      phone: nepalMobile(body.phone),
      idNumber: visitorIdNumber(body.idNumber),
      personCount,
      visitDate: dateValue(body.visitDate, "Date"),
      inTime: inTime.slice(0, 5),
      outTime: outTime.slice(0, 5),
      fileName,
      fileData,
    };
  }

  async listComplaints(tenantId: string, q?: string) {
    const filters = [eq(officeComplaints.tenantId, tenantId)];
    if (q?.trim()) {
      const needle = `%${q.trim().toLowerCase()}%`;
      filters.push(
        sql`(lower(${officeComplaints.complaintBy}) like ${needle} or lower(${officeComplaints.complaintType}) like ${needle} or lower(${officeComplaints.source}) like ${needle} or coalesce(lower(${officeComplaints.phone}), '') like ${needle})`,
      );
    }
    return this.db
      .select({
        id: officeComplaints.id,
        complaintBy: officeComplaints.complaintBy,
        complaintType: officeComplaints.complaintType,
        source: officeComplaints.source,
        phone: officeComplaints.phone,
        complaintDate: officeComplaints.complaintDate,
        actionsTaken: officeComplaints.actionsTaken,
        assigned: officeComplaints.assigned,
        description: officeComplaints.description,
        fileName: officeComplaints.fileName,
      })
      .from(officeComplaints)
      .where(and(...filters))
      .orderBy(desc(officeComplaints.createdAt));
  }

  async createComplaint(tenantId: string, body: Record<string, unknown>) {
    const payload = await this.complaintPayload(tenantId, body);
    const [row] = await this.db
      .insert(officeComplaints)
      .values({ tenantId, ...payload })
      .returning({ id: officeComplaints.id });
    const rows = await this.listComplaints(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updateComplaint(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireComplaint(tenantId, id);
    const payload = await this.complaintPayload(tenantId, body, true);
    await this.db
      .update(officeComplaints)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officeComplaints.id, id), eq(officeComplaints.tenantId, tenantId)));
    const rows = await this.listComplaints(tenantId);
    return rows.find((item) => item.id === id);
  }

  async complaintFile(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ fileName: officeComplaints.fileName, fileData: officeComplaints.fileData })
      .from(officeComplaints)
      .where(and(eq(officeComplaints.id, id), eq(officeComplaints.tenantId, tenantId)))
      .limit(1);
    if (!row?.fileData) throw new NotFoundException("This complaint has no file.");
    return row;
  }

  async deleteComplaint(tenantId: string, id: string) {
    await this.requireComplaint(tenantId, id);
    await this.db.delete(officeComplaints).where(and(eq(officeComplaints.id, id), eq(officeComplaints.tenantId, tenantId)));
    return { ok: true };
  }

  private async requireComplaint(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: officeComplaints.id })
      .from(officeComplaints)
      .where(and(eq(officeComplaints.id, id), eq(officeComplaints.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Complaint not found.");
  }

  private async complaintPayload(tenantId: string, body: Record<string, unknown>, updating = false) {
    const complaintType = required(body.complaintType, "Complaint type");
    const source = required(body.source, "Complaint source");
    await this.assertSetupValue(tenantId, "Complaint Type", complaintType);
    await this.assertSetupValue(tenantId, "Source", source);
    const fileName = optional(body.fileName);
    const fileData = optional(body.fileData);
    if (fileData && fileData.length > 600_000) throw new BadRequestException("File is too large.");
    return {
      complaintBy: required(body.complaintBy, "Complaint by"),
      complaintType,
      source,
      phone: nepalMobile(body.phone),
      complaintDate: optional(body.complaintDate) ? dateValue(body.complaintDate, "Date") : null,
      actionsTaken: optional(body.actionsTaken),
      assigned: optional(body.assigned),
      description: optional(body.description),
      ...(fileData || !updating ? { fileName, fileData } : {}),
    };
  }

  async listPostalReceive(tenantId: string, q?: string) {
    const filters = [eq(officePostalReceive.tenantId, tenantId)];
    if (q?.trim()) {
      const needle = `%${q.trim().toLowerCase()}%`;
      filters.push(
        sql`(lower(${officePostalReceive.fromTitle}) like ${needle} or lower(${officePostalReceive.toTitle}) like ${needle} or lower(${officePostalReceive.referenceNo}) like ${needle} or lower(${officePostalReceive.address}) like ${needle} or coalesce(lower(${officePostalReceive.note}), '') like ${needle})`,
      );
    }
    return this.db
      .select({
        id: officePostalReceive.id,
        fromTitle: officePostalReceive.fromTitle,
        referenceNo: officePostalReceive.referenceNo,
        address: officePostalReceive.address,
        note: officePostalReceive.note,
        toTitle: officePostalReceive.toTitle,
        receiveDate: officePostalReceive.receiveDate,
        fileName: officePostalReceive.fileName,
      })
      .from(officePostalReceive)
      .where(and(...filters))
      .orderBy(desc(officePostalReceive.createdAt));
  }

  async createPostalReceive(tenantId: string, body: Record<string, unknown>) {
    const payload = this.postalReceivePayload(body);
    const [row] = await this.db
      .insert(officePostalReceive)
      .values({ tenantId, ...payload })
      .returning({ id: officePostalReceive.id });
    const rows = await this.listPostalReceive(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updatePostalReceive(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requirePostalReceive(tenantId, id);
    const payload = this.postalReceivePayload(body, true);
    await this.db
      .update(officePostalReceive)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officePostalReceive.id, id), eq(officePostalReceive.tenantId, tenantId)));
    const rows = await this.listPostalReceive(tenantId);
    return rows.find((item) => item.id === id);
  }

  async postalReceiveFile(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ fileName: officePostalReceive.fileName, fileData: officePostalReceive.fileData })
      .from(officePostalReceive)
      .where(and(eq(officePostalReceive.id, id), eq(officePostalReceive.tenantId, tenantId)))
      .limit(1);
    if (!row?.fileData) throw new NotFoundException("This postal receive has no file.");
    return row;
  }

  async deletePostalReceive(tenantId: string, id: string) {
    await this.requirePostalReceive(tenantId, id);
    await this.db.delete(officePostalReceive).where(and(eq(officePostalReceive.id, id), eq(officePostalReceive.tenantId, tenantId)));
    return { ok: true };
  }

  private async requirePostalReceive(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: officePostalReceive.id })
      .from(officePostalReceive)
      .where(and(eq(officePostalReceive.id, id), eq(officePostalReceive.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Postal receive not found.");
  }

  private postalReceivePayload(body: Record<string, unknown>, updating = false) {
    const fileName = optional(body.fileName);
    const fileData = optional(body.fileData);
    if (fileData && fileData.length > 600_000) throw new BadRequestException("File is too large.");
    return {
      fromTitle: required(body.fromTitle, "From title"),
      referenceNo: required(body.referenceNo, "Reference no"),
      address: required(body.address, "Address"),
      note: optional(body.note),
      toTitle: required(body.toTitle, "To title"),
      receiveDate: optional(body.receiveDate) ? dateValue(body.receiveDate, "Date") : null,
      ...(fileData || !updating ? { fileName, fileData } : {}),
    };
  }

  async listPostalDispatch(tenantId: string, q?: string) {
    const filters = [eq(officePostalDispatch.tenantId, tenantId)];
    if (q?.trim()) {
      const needle = `%${q.trim().toLowerCase()}%`;
      filters.push(
        sql`(lower(${officePostalDispatch.fromTitle}) like ${needle} or lower(${officePostalDispatch.toTitle}) like ${needle} or lower(${officePostalDispatch.referenceNo}) like ${needle} or lower(${officePostalDispatch.address}) like ${needle} or lower(${officePostalDispatch.note}) like ${needle})`,
      );
    }
    return this.db
      .select({
        id: officePostalDispatch.id,
        toTitle: officePostalDispatch.toTitle,
        referenceNo: officePostalDispatch.referenceNo,
        address: officePostalDispatch.address,
        note: officePostalDispatch.note,
        fromTitle: officePostalDispatch.fromTitle,
        dispatchDate: officePostalDispatch.dispatchDate,
        fileName: officePostalDispatch.fileName,
      })
      .from(officePostalDispatch)
      .where(and(...filters))
      .orderBy(desc(officePostalDispatch.createdAt));
  }

  async createPostalDispatch(tenantId: string, body: Record<string, unknown>) {
    const payload = this.postalDispatchPayload(body);
    const [row] = await this.db
      .insert(officePostalDispatch)
      .values({ tenantId, ...payload })
      .returning({ id: officePostalDispatch.id });
    const rows = await this.listPostalDispatch(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updatePostalDispatch(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requirePostalDispatch(tenantId, id);
    const payload = this.postalDispatchPayload(body, true);
    await this.db
      .update(officePostalDispatch)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officePostalDispatch.id, id), eq(officePostalDispatch.tenantId, tenantId)));
    const rows = await this.listPostalDispatch(tenantId);
    return rows.find((item) => item.id === id);
  }

  async postalDispatchFile(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ fileName: officePostalDispatch.fileName, fileData: officePostalDispatch.fileData })
      .from(officePostalDispatch)
      .where(and(eq(officePostalDispatch.id, id), eq(officePostalDispatch.tenantId, tenantId)))
      .limit(1);
    if (!row?.fileData) throw new NotFoundException("This postal dispatch has no file.");
    return row;
  }

  async deletePostalDispatch(tenantId: string, id: string) {
    await this.requirePostalDispatch(tenantId, id);
    await this.db.delete(officePostalDispatch).where(and(eq(officePostalDispatch.id, id), eq(officePostalDispatch.tenantId, tenantId)));
    return { ok: true };
  }

  private async requirePostalDispatch(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: officePostalDispatch.id })
      .from(officePostalDispatch)
      .where(and(eq(officePostalDispatch.id, id), eq(officePostalDispatch.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Postal dispatch not found.");
  }

  private postalDispatchPayload(body: Record<string, unknown>, updating = false) {
    const fileName = optional(body.fileName);
    const fileData = optional(body.fileData);
    if (fileData && fileData.length > 600_000) throw new BadRequestException("File is too large.");
    return {
      toTitle: required(body.toTitle, "To title"),
      referenceNo: required(body.referenceNo, "Reference no"),
      address: required(body.address, "Address"),
      note: required(body.note, "Note"),
      fromTitle: required(body.fromTitle, "From title"),
      dispatchDate: optional(body.dispatchDate) ? dateValue(body.dispatchDate, "Date") : null,
      ...(fileData || !updating ? { fileName, fileData } : {}),
    };
  }

  async listPhoneCalls(tenantId: string, q?: string) {
    const filters = [eq(officePhoneCalls.tenantId, tenantId)];
    if (q?.trim()) {
      const needle = `%${q.trim().toLowerCase()}%`;
      filters.push(
        sql`(coalesce(lower(${officePhoneCalls.name}), '') like ${needle} or lower(${officePhoneCalls.phone}) like ${needle} or lower(${officePhoneCalls.callType}) like ${needle} or coalesce(lower(${officePhoneCalls.description}), '') like ${needle})`,
      );
    }
    return this.db
      .select({
        id: officePhoneCalls.id,
        name: officePhoneCalls.name,
        phone: officePhoneCalls.phone,
        callDate: officePhoneCalls.callDate,
        followUpDate: officePhoneCalls.followUpDate,
        duration: officePhoneCalls.duration,
        description: officePhoneCalls.description,
        callType: officePhoneCalls.callType,
      })
      .from(officePhoneCalls)
      .where(and(...filters))
      .orderBy(desc(officePhoneCalls.createdAt));
  }

  async createPhoneCall(tenantId: string, body: Record<string, unknown>) {
    const payload = this.phoneCallPayload(body);
    const [row] = await this.db
      .insert(officePhoneCalls)
      .values({ tenantId, ...payload })
      .returning({ id: officePhoneCalls.id });
    const rows = await this.listPhoneCalls(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updatePhoneCall(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requirePhoneCall(tenantId, id);
    const payload = this.phoneCallPayload(body);
    await this.db
      .update(officePhoneCalls)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officePhoneCalls.id, id), eq(officePhoneCalls.tenantId, tenantId)));
    const rows = await this.listPhoneCalls(tenantId);
    return rows.find((item) => item.id === id);
  }

  async deletePhoneCall(tenantId: string, id: string) {
    await this.requirePhoneCall(tenantId, id);
    await this.db.delete(officePhoneCalls).where(and(eq(officePhoneCalls.id, id), eq(officePhoneCalls.tenantId, tenantId)));
    return { ok: true };
  }

  private async requirePhoneCall(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: officePhoneCalls.id })
      .from(officePhoneCalls)
      .where(and(eq(officePhoneCalls.id, id), eq(officePhoneCalls.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Phone call not found.");
  }

  private phoneCallPayload(body: Record<string, unknown>) {
    const callType = required(body.callType, "Type");
    if (!["Incoming", "Outgoing"].includes(callType)) throw new BadRequestException("Type must be Incoming or Outgoing.");
    return {
      name: personName(body.name, "Name", false),
      phone: nepalMobileRequired(body.phone),
      callDate: optional(body.callDate) ? dateValue(body.callDate, "Date") : null,
      followUpDate: optional(body.followUpDate) ? dateValue(body.followUpDate, "Follow up date") : null,
      duration: optional(body.duration),
      description: optional(body.description),
      callType,
    };
  }

  async listAdminSetups(tenantId: string, type?: string) {
    const filters = [eq(officeAdminSetups.tenantId, tenantId)];
    if (type?.trim()) filters.push(eq(officeAdminSetups.type, type.trim()));
    return this.db
      .select({
        id: officeAdminSetups.id,
        type: officeAdminSetups.type,
        name: officeAdminSetups.name,
        description: officeAdminSetups.description,
      })
      .from(officeAdminSetups)
      .where(and(...filters))
      .orderBy(officeAdminSetups.type, officeAdminSetups.name);
  }

  async createAdminSetup(tenantId: string, body: Record<string, unknown>) {
    const payload = this.adminSetupPayload(body);
    const [row] = await this.db
      .insert(officeAdminSetups)
      .values({ tenantId, ...payload })
      .returning({ id: officeAdminSetups.id });
    const rows = await this.listAdminSetups(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updateAdminSetup(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireAdminSetup(tenantId, id);
    const payload = this.adminSetupPayload(body);
    await this.db
      .update(officeAdminSetups)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officeAdminSetups.id, id), eq(officeAdminSetups.tenantId, tenantId)));
    const rows = await this.listAdminSetups(tenantId);
    return rows.find((item) => item.id === id);
  }

  async deleteAdminSetup(tenantId: string, id: string) {
    await this.requireAdminSetup(tenantId, id);
    await this.db.delete(officeAdminSetups).where(and(eq(officeAdminSetups.id, id), eq(officeAdminSetups.tenantId, tenantId)));
    return { ok: true };
  }

  private async requireAdminSetup(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: officeAdminSetups.id })
      .from(officeAdminSetups)
      .where(and(eq(officeAdminSetups.id, id), eq(officeAdminSetups.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Admin setup not found.");
  }

  private adminSetupPayload(body: Record<string, unknown>) {
    const type = required(body.type, "Type");
    if (!ADMIN_SETUP_TYPES.includes(type as (typeof ADMIN_SETUP_TYPES)[number])) {
      throw new BadRequestException("Pick a setup type.");
    }
    return {
      type,
      name: setupLabel(body.name, "Name"),
      description: setupLabel(body.description, "Description", false),
    };
  }

  async listIdCards(tenantId: string, q?: string, role?: string) {
    const filters = [eq(officeIdCards.tenantId, tenantId)];
    if (role?.trim()) filters.push(eq(officeIdCards.role, role.trim()));
    if (q?.trim()) {
      const needle = `%${q.trim().toLowerCase()}%`;
      filters.push(sql`(lower(${officeIdCards.title}) like ${needle} or lower(${officeIdCards.role}) like ${needle})`);
    }
    return this.db
      .select({
        id: officeIdCards.id,
        title: officeIdCards.title,
        role: officeIdCards.role,
      })
      .from(officeIdCards)
      .where(and(...filters))
      .orderBy(desc(officeIdCards.createdAt));
  }

  async getIdCard(tenantId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(officeIdCards)
      .where(and(eq(officeIdCards.id, id), eq(officeIdCards.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("ID card not found.");
    return row;
  }

  async createIdCard(tenantId: string, body: Record<string, unknown>) {
    const payload = this.idCardPayload(body);
    const [row] = await this.db.insert(officeIdCards).values({ tenantId, ...payload }).returning({ id: officeIdCards.id });
    return this.getIdCard(tenantId, row.id);
  }

  async updateIdCard(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.getIdCard(tenantId, id);
    const payload = this.idCardPayload(body);
    await this.db
      .update(officeIdCards)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officeIdCards.id, id), eq(officeIdCards.tenantId, tenantId)));
    return this.getIdCard(tenantId, id);
  }

  async deleteIdCard(tenantId: string, id: string) {
    await this.getIdCard(tenantId, id);
    await this.db.delete(officeIdCards).where(and(eq(officeIdCards.id, id), eq(officeIdCards.tenantId, tenantId)));
    return { ok: true };
  }

  async generateIdCards(tenantId: string, cardId: string, body: Record<string, unknown>) {
    const card = await this.getIdCard(tenantId, cardId);
    const gap = Number(body.gridGapPx);
    const count = Number(body.personCount);
    if (!Number.isFinite(gap) || gap < 0) throw new BadRequestException("Grid gap must be a number.");
    if (!Number.isInteger(count) || count < 0) throw new BadRequestException("Person count is invalid.");
    const [row] = await this.db
      .insert(officeIdCardPrints)
      .values({ tenantId, cardId: card.id, role: card.role, gridGapPx: Math.round(gap), personCount: count })
      .returning({ id: officeIdCardPrints.id });
    return { id: row.id, cardId: card.id, role: card.role, gridGapPx: Math.round(gap), personCount: count };
  }

  listContentTypes(tenantId: string) {
    return this.db
      .select({
        id: officeContentTypes.id,
        name: officeContentTypes.name,
        description: officeContentTypes.description,
      })
      .from(officeContentTypes)
      .where(eq(officeContentTypes.tenantId, tenantId))
      .orderBy(asc(officeContentTypes.name));
  }

  async createContentType(tenantId: string, body: Record<string, unknown>) {
    const payload = this.contentTypePayload(body);
    await this.assertContentTypeName(tenantId, payload.name);
    const [row] = await this.db.insert(officeContentTypes).values({ tenantId, ...payload }).returning({ id: officeContentTypes.id });
    const rows = await this.listContentTypes(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updateContentType(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireContentType(tenantId, id);
    const payload = this.contentTypePayload(body);
    await this.assertContentTypeName(tenantId, payload.name, id);
    await this.db
      .update(officeContentTypes)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officeContentTypes.id, id), eq(officeContentTypes.tenantId, tenantId)));
    const rows = await this.listContentTypes(tenantId);
    return rows.find((item) => item.id === id);
  }

  async deleteContentType(tenantId: string, id: string) {
    await this.requireContentType(tenantId, id);
    const [used] = await this.db
      .select({ id: officeContents.id })
      .from(officeContents)
      .where(and(eq(officeContents.tenantId, tenantId), eq(officeContents.contentTypeId, id)))
      .limit(1);
    if (used) throw new BadRequestException("This content type is in use.");
    await this.db.delete(officeContentTypes).where(and(eq(officeContentTypes.id, id), eq(officeContentTypes.tenantId, tenantId)));
    return { ok: true };
  }

  listContents(tenantId: string) {
    return this.db
      .select({
        id: officeContents.id,
        contentTypeId: officeContents.contentTypeId,
        contentTypeName: officeContentTypes.name,
        youtubeUrl: officeContents.youtubeUrl,
        fileName: officeContents.fileName,
        fileSize: officeContents.fileSize,
        uploadedByName: officeContents.uploadedByName,
        createdAt: officeContents.createdAt,
      })
      .from(officeContents)
      .innerJoin(officeContentTypes, eq(officeContentTypes.id, officeContents.contentTypeId))
      .where(and(eq(officeContents.tenantId, tenantId), eq(officeContents.kind, "content")))
      .orderBy(desc(officeContents.createdAt));
  }

  async createContent(tenantId: string, user: { id: string; name: string }, body: Record<string, unknown>) {
    const payload = await this.contentPayload(tenantId, body);
    const [row] = await this.db
      .insert(officeContents)
      .values({ tenantId, uploadedById: user.id, uploadedByName: user.name, ...payload })
      .returning({ id: officeContents.id });
    const rows = await this.listContents(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updateContent(tenantId: string, id: string, body: Record<string, unknown>) {
    const current = await this.requireContent(tenantId, id);
    const payload = await this.contentPayload(tenantId, body, current);
    await this.db
      .update(officeContents)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officeContents.id, id), eq(officeContents.tenantId, tenantId)));
    const rows = await this.listContents(tenantId);
    return rows.find((item) => item.id === id);
  }

  async deleteContent(tenantId: string, id: string) {
    await this.requireContent(tenantId, id);
    await this.db.delete(officeContents).where(and(eq(officeContents.id, id), eq(officeContents.tenantId, tenantId)));
    return { ok: true };
  }

  async contentFile(tenantId: string, id: string) {
    const row = await this.requireContent(tenantId, id);
    if (!row.fileData) throw new NotFoundException("This item has no file");
    return { name: row.fileName, data: row.fileData };
  }

  listSharedContents(tenantId: string) {
    return this.db
      .select({
        id: officeSharedContents.id,
        contentId: officeSharedContents.contentId,
        title: officeSharedContents.title,
        classId: officeSharedContents.classId,
        className: classes.name,
        sectionId: officeSharedContents.sectionId,
        sectionName: academicSections.name,
        shareDate: officeSharedContents.shareDate,
        validUpto: officeSharedContents.validUpto,
        description: officeSharedContents.description,
        sharedByName: officeSharedContents.sharedByName,
      })
      .from(officeSharedContents)
      .innerJoin(classes, eq(classes.id, officeSharedContents.classId))
      .innerJoin(academicSections, eq(academicSections.id, officeSharedContents.sectionId))
      .where(eq(officeSharedContents.tenantId, tenantId))
      .orderBy(desc(officeSharedContents.shareDate), desc(officeSharedContents.createdAt));
  }

  async createSharedContent(tenantId: string, user: { id: string; name: string }, body: Record<string, unknown>) {
    const payload = await this.sharedContentPayload(tenantId, body);
    const [row] = await this.db
      .insert(officeSharedContents)
      .values({ tenantId, sharedById: user.id, sharedByName: user.name, ...payload })
      .returning({ id: officeSharedContents.id });
    const rows = await this.listSharedContents(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updateSharedContent(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireSharedContent(tenantId, id);
    const payload = await this.sharedContentPayload(tenantId, body);
    await this.db
      .update(officeSharedContents)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officeSharedContents.id, id), eq(officeSharedContents.tenantId, tenantId)));
    const rows = await this.listSharedContents(tenantId);
    return rows.find((item) => item.id === id);
  }

  async deleteSharedContent(tenantId: string, id: string) {
    await this.requireSharedContent(tenantId, id);
    await this.db.delete(officeSharedContents).where(and(eq(officeSharedContents.id, id), eq(officeSharedContents.tenantId, tenantId)));
    return { ok: true };
  }

  listVideos(tenantId: string) {
    return this.db
      .select({
        id: officeVideos.id,
        classId: officeVideos.classId,
        className: classes.name,
        sectionId: officeVideos.sectionId,
        sectionName: academicSections.name,
        title: officeVideos.title,
        videoLink: officeVideos.videoLink,
        description: officeVideos.description,
        uploadedByName: officeVideos.uploadedByName,
        createdAt: officeVideos.createdAt,
      })
      .from(officeVideos)
      .innerJoin(classes, eq(classes.id, officeVideos.classId))
      .innerJoin(academicSections, eq(academicSections.id, officeVideos.sectionId))
      .where(eq(officeVideos.tenantId, tenantId))
      .orderBy(desc(officeVideos.createdAt));
  }

  async createVideo(tenantId: string, user: { id: string; name: string }, body: Record<string, unknown>) {
    const payload = await this.videoPayload(tenantId, body);
    const [row] = await this.db
      .insert(officeVideos)
      .values({ tenantId, uploadedById: user.id, uploadedByName: user.name, ...payload })
      .returning({ id: officeVideos.id });
    const rows = await this.listVideos(tenantId);
    return rows.find((item) => item.id === row.id);
  }

  async updateVideo(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireVideo(tenantId, id);
    const payload = await this.videoPayload(tenantId, body);
    await this.db
      .update(officeVideos)
      .set({ ...payload, updatedAt: new Date() })
      .where(and(eq(officeVideos.id, id), eq(officeVideos.tenantId, tenantId)));
    const rows = await this.listVideos(tenantId);
    return rows.find((item) => item.id === id);
  }

  async deleteVideo(tenantId: string, id: string) {
    await this.requireVideo(tenantId, id);
    await this.db.delete(officeVideos).where(and(eq(officeVideos.id, id), eq(officeVideos.tenantId, tenantId)));
    return { ok: true };
  }

  private contentTypePayload(body: Record<string, unknown>) {
    return { name: required(body.name, "Name"), description: optional(body.description) };
  }

  private async requireContentType(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: officeContentTypes.id })
      .from(officeContentTypes)
      .where(and(eq(officeContentTypes.id, id), eq(officeContentTypes.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Content type not found");
  }

  private async assertContentTypeName(tenantId: string, name: string, exceptId?: string) {
    const rows = await this.listContentTypes(tenantId);
    if (rows.some((row) => row.name.toLowerCase() === name.toLowerCase() && row.id !== exceptId)) {
      throw new BadRequestException("A content type with this name already exists.");
    }
  }

  private async contentPayload(
    tenantId: string,
    body: Record<string, unknown>,
    current?: { youtubeUrl: string | null; fileName: string | null; fileData: string | null; fileSize: number | null; contentTypeId: string },
  ) {
    const contentTypeId = required(body.contentTypeId, "Content Type");
    await this.requireContentType(tenantId, contentTypeId);
    const youtubeUrl = this.youtubeUrl(optional(body.youtubeUrl));
    const keepFile = Boolean(current) && body.fileData === undefined && body.fileName === undefined;
    const file = keepFile
      ? { fileName: current?.fileName ?? null, fileData: current?.fileData ?? null, fileSize: current?.fileSize ?? null }
      : this.downloadFileFrom(body, false);
    if (!file.fileData && !youtubeUrl) {
      throw new BadRequestException("Add a YouTube link or upload a file.");
    }
    return { kind: "content" as const, contentTypeId, youtubeUrl, ...file };
  }

  private youtubeUrl(value: string | null) {
    if (!value) return null;
    try {
      const url = new URL(value);
      const host = url.hostname.replace(/^www\./, "");
      if (host !== "youtube.com" && host !== "youtu.be" && host !== "m.youtube.com") {
        throw new BadRequestException("Enter a valid YouTube link.");
      }
    } catch (err) {
      if (err instanceof BadRequestException) throw err;
      throw new BadRequestException("Enter a valid YouTube link.");
    }
    return value;
  }

  private downloadFileFrom(body: Record<string, unknown>, requiredFile: boolean) {
    const name = optional(body.fileName);
    const data = optional(body.fileData);
    if (!data) {
      if (requiredFile) throw new BadRequestException("A file is required");
      return { fileName: null as string | null, fileData: null as string | null, fileSize: null as number | null };
    }
    const match = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(data);
    if (!match) throw new BadRequestException("The file could not be read.");
    const mime = match[1] ?? "";
    const payload = match[2] ?? "";
    const allowed =
      /^(image\/jpeg|image\/png|application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.wordprocessingml\.document|application\/vnd\.openxmlformats-officedocument\.spreadsheetml\.sheet|application\/vnd\.ms-excel|application\/zip|application\/x-zip-compressed|application\/x-rar-compressed|application\/vnd\.rar|text\/plain|application\/octet-stream)$/.test(
        mime,
      ) || /\.(jpe?g|png|pdf|docx?|xlsx?|txt|zip|rar)$/i.test(name ?? "");
    if (!allowed) throw new BadRequestException("jpg, png, jpeg, pdf, doc, docx, txt, xlsx, rar, zip are allowed for upload");
    if (data.length > 2_800_000) throw new BadRequestException("File is too large.");
    const size = Number(body.fileSize);
    return {
      fileName: name ?? "file",
      fileData: data,
      fileSize: Number.isFinite(size) && size > 0 ? Math.round(size) : Math.floor((payload.length * 3) / 4),
    };
  }

  private async requireContent(tenantId: string, id: string) {
    const [row] = await this.db
      .select()
      .from(officeContents)
      .where(and(eq(officeContents.id, id), eq(officeContents.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Content not found");
    return row;
  }

  private async sharedContentPayload(tenantId: string, body: Record<string, unknown>) {
    const title = required(body.title, "Title");
    const { classId, sectionId } = await this.requireClassSection(tenantId, body.classId, body.sectionId);
    const shareDate = dateValue(body.shareDate, "Share Date");
    const validUpto = dateValue(body.validUpto, "Valid Upto");
    if (validUpto < shareDate) throw new BadRequestException("Valid upto cannot be before the share date.");
    const contentId = optional(body.contentId);
    if (contentId) await this.requireContent(tenantId, contentId);
    return { title, classId, sectionId, shareDate, validUpto, description: optional(body.description), contentId };
  }

  private async requireSharedContent(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: officeSharedContents.id })
      .from(officeSharedContents)
      .where(and(eq(officeSharedContents.id, id), eq(officeSharedContents.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Shared content not found");
  }

  private async videoPayload(tenantId: string, body: Record<string, unknown>) {
    const title = required(body.title, "Title");
    const { classId, sectionId } = await this.requireClassSection(tenantId, body.classId, body.sectionId);
    return {
      title,
      classId,
      sectionId,
      videoLink: this.httpUrl(required(body.videoLink, "Video Link"), "Video Link"),
      description: optional(body.description),
    };
  }

  private async requireVideo(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: officeVideos.id })
      .from(officeVideos)
      .where(and(eq(officeVideos.id, id), eq(officeVideos.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Video not found");
  }

  private async requireClassSection(tenantId: string, classValue: unknown, sectionValue: unknown) {
    const classId = required(classValue, "Class");
    const sectionId = required(sectionValue, "Section");
    const [room] = await this.db
      .select({ id: classes.id })
      .from(classes)
      .where(and(eq(classes.id, classId), eq(classes.tenantId, tenantId)))
      .limit(1);
    if (!room) throw new BadRequestException("Class was not found.");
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
    return { classId, sectionId };
  }

  private httpUrl(value: string, label: string) {
    try {
      const url = new URL(value);
      if (url.protocol !== "http:" && url.protocol !== "https:") throw new Error("bad");
      return value;
    } catch {
      throw new BadRequestException(`Enter a valid ${label.toLowerCase()}.`);
    }
  }

  private async assertSetupValue(tenantId: string, type: string, value: string) {
    const rows = await this.listAdminSetups(tenantId, type);
    if (!rows.length) return;
    if (!rows.some((item) => item.name.toLowerCase() === value.toLowerCase())) {
      throw new BadRequestException(`Pick a ${type.toLowerCase()} from Admin Setup.`);
    }
  }

  private idCardPayload(body: Record<string, unknown>) {
    const role = required(body.role, "Applicable user");
    const layout = required(body.layout, "Admin layout");
    const photoStyle = required(body.photoStyle, "User photo style");
    if (!["Student", "Admin", "Employee"].includes(role)) throw new BadRequestException("Pick an applicable user.");
    if (!["Vertical", "Horizontal"].includes(layout)) throw new BadRequestException("Pick a layout.");
    if (!["Circle", "Square", "Rounded"].includes(photoStyle)) throw new BadRequestException("Pick a photo style.");
    const signatureImage = optional(body.signatureImage);
    if (!signatureImage) throw new BadRequestException("Signature is required.");
    return {
      title: required(body.title, "ID card title"),
      role,
      layout,
      pageWidthMm: mmValue(body.pageWidthMm),
      pageHeightMm: mmValue(body.pageHeightMm),
      photoStyle,
      photoWidthMm: mmValue(body.photoWidthMm),
      photoHeightMm: mmValue(body.photoHeightMm),
      topSpaceMm: mmValue(body.topSpaceMm),
      bottomSpaceMm: mmValue(body.bottomSpaceMm),
      leftSpaceMm: mmValue(body.leftSpaceMm),
      rightSpaceMm: mmValue(body.rightSpaceMm),
      backgroundImage: imageValue(body.backgroundImage),
      profileImage: imageValue(body.profileImage),
      logoImage: imageValue(body.logoImage),
      signatureImage,
      showAdmissionNo: flagValue(body.showAdmissionNo),
      showName: flagValue(body.showName),
      showClass: flagValue(body.showClass),
      showFatherName: flagValue(body.showFatherName),
      showMotherName: flagValue(body.showMotherName),
      showAddress: flagValue(body.showAddress),
      showDob: flagValue(body.showDob),
      showBloodGroup: flagValue(body.showBloodGroup),
    };
  }
}

const ADMIN_SETUP_TYPES = ["Purpose", "Complaint Type", "Source", "Reference"] as const;

function mmValue(value: unknown) {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > 500) throw new BadRequestException("Enter a valid millimetre size.");
  return String(n);
}

function flagValue(value: unknown) {
  if (value === false || value === "No" || value === "false") return false;
  return true;
}

function imageValue(value: unknown) {
  const data = optional(value);
  if (data && data.length > 1_200_000) throw new BadRequestException("Image is too large.");
  return data;
}

function queryStatus(value: unknown) {
  const status = required(value, "Status");
  if (!["open", "in_progress", "admitted", "closed"].includes(status)) throw new BadRequestException("Pick a valid status.");
  return status;
}
