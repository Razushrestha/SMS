import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import {
  auditEvents,
  chatMessages,
  chats,
  classes,
  employees,
  parentStudents,
  academicSections,
  classSectionAssignments,
  periods,
  rooms,
  students,
  subjects,
  teacherAvailability,
  timetablePlans,
  timetableSettings,
  timetableSlots,
  timetableSubstitutions,
  type Database,
} from "@nepatronix/db";
import { SQL, and, asc, count, desc, eq, isNull, ne, or } from "drizzle-orm";
import { DB } from "../db/db.module";
import { weekdays } from "./traits";

const PERIOD_KINDS = ["teaching", "break", "lunch", "assembly", "activity"] as const;
const ROOM_TYPES = ["classroom", "computer_lab", "science_lab", "library", "other"] as const;
const DEFAULT_DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];

type SlotDraft = { weekday: string; periodId: string; roomId: string; subjectId: string; teacherId: string; sectionId: string };

function required(value: unknown, label: string) {
  if (typeof value !== "string" || value.trim().length === 0) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function optionalText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

const MAX_CLASSROOM_CAPACITY = 200;

function requiredCapacity(value: unknown) {
  const raw = typeof value === "number" ? String(value) : typeof value === "string" ? value.trim() : "";
  if (!raw) throw new BadRequestException("Capacity is required");
  const capacity = Number(raw);
  if (!Number.isInteger(capacity) || capacity < 0) throw new BadRequestException("Capacity must be a whole number");
  if (capacity > MAX_CLASSROOM_CAPACITY) throw new BadRequestException("Capacity is too high");
  return capacity;
}

@Injectable()
export class TimetableService {
  constructor(@Inject(DB) private readonly db: Database) {}

  async settings(tenantId: string) {
    const [row] = await this.db.select().from(timetableSettings).where(eq(timetableSettings.tenantId, tenantId)).limit(1);
    if (row) return row;
    const [created] = await this.db
      .insert(timetableSettings)
      .values({ tenantId, weekdays: DEFAULT_DAYS })
      .returning();
    return created;
  }

  async saveSettings(tenantId: string, body: Record<string, unknown>) {
    const raw = Array.isArray(body.weekdays) ? body.weekdays.filter((day): day is string => typeof day === "string") : [];
    const days = raw.filter((day) => weekdays.includes(day as (typeof weekdays)[number]));
    if (!days.length) throw new BadRequestException("Select at least one working day");
    await this.settings(tenantId);
    const [row] = await this.db
      .update(timetableSettings)
      .set({ weekdays: days, updatedAt: new Date() })
      .where(eq(timetableSettings.tenantId, tenantId))
      .returning();
    return row;
  }

  periods(tenantId: string) {
    return this.db.select().from(periods).where(eq(periods.tenantId, tenantId)).orderBy(asc(periods.sortOrder), asc(periods.startsAt));
  }

  async addPeriod(tenantId: string, body: Record<string, unknown>) {
    this.assertKind(body.kind);
    const [row] = await this.db
      .insert(periods)
      .values({
        tenantId,
        name: required(body.name, "Period"),
        startsAt: required(body.startsAt, "Start"),
        endsAt: this.assertTimeRange(required(body.startsAt, "Start"), required(body.endsAt, "End")),
        sortOrder: Number(body.sortOrder) || ((await this.periods(tenantId)).length + 1),
        kind: optionalText(body.kind) || "teaching",
        status: body.status === "inactive" ? "inactive" : "active",
      })
      .returning();
    return row;
  }

  async updatePeriod(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requirePeriod(tenantId, id);
    if (body.kind !== undefined) this.assertKind(body.kind);
    const [row] = await this.db
      .update(periods)
      .set({
        ...(typeof body.name === "string" ? { name: required(body.name, "Period") } : {}),
        ...(typeof body.startsAt === "string" ? { startsAt: required(body.startsAt, "Start") } : {}),
        ...(typeof body.endsAt === "string" ? { endsAt: required(body.endsAt, "End") } : {}),
        ...(body.sortOrder !== undefined ? { sortOrder: Number(body.sortOrder) || 1 } : {}),
        ...(typeof body.kind === "string" ? { kind: body.kind } : {}),
        ...(typeof body.status === "string" ? { status: body.status === "inactive" ? "inactive" : "active" } : {}),
      })
      .where(and(eq(periods.id, id), eq(periods.tenantId, tenantId)))
      .returning();
    return row;
  }

  async deletePeriod(tenantId: string, id: string) {
    const [used] = await this.db.select({ id: timetableSlots.id }).from(timetableSlots).where(and(eq(timetableSlots.periodId, id), eq(timetableSlots.tenantId, tenantId))).limit(1);
    if (used) throw new ConflictException("This period is used on the timetable. Remove those slots first.");
    await this.db.delete(periods).where(and(eq(periods.id, id), eq(periods.tenantId, tenantId)));
    return { ok: true };
  }

  rooms(tenantId: string) {
    return this.db.select().from(rooms).where(eq(rooms.tenantId, tenantId)).orderBy(rooms.name);
  }

  async addRoom(tenantId: string, body: Record<string, unknown>) {
    this.assertRoomType(body.roomType);
    const [row] = await this.db
      .insert(rooms)
      .values({
        tenantId,
        name: required(body.name, "Room"),
        roomType: optionalText(body.roomType) || "classroom",
        capacity: requiredCapacity(body.capacity),
        building: optionalText(body.building),
        status: body.status === "inactive" ? "inactive" : "active",
      })
      .returning();
    return row;
  }

  async updateRoom(tenantId: string, id: string, body: Record<string, unknown>) {
    await this.requireRoom(tenantId, id);
    if (body.roomType !== undefined) this.assertRoomType(body.roomType);
    const [row] = await this.db
      .update(rooms)
      .set({
        ...(typeof body.name === "string" ? { name: required(body.name, "Room") } : {}),
        ...(typeof body.roomType === "string" ? { roomType: body.roomType } : {}),
        ...(body.capacity !== undefined ? { capacity: requiredCapacity(body.capacity) } : {}),
        ...(typeof body.building === "string" ? { building: body.building.trim() } : {}),
        ...(typeof body.status === "string" ? { status: body.status === "inactive" ? "inactive" : "active" } : {}),
      })
      .where(and(eq(rooms.id, id), eq(rooms.tenantId, tenantId)))
      .returning();
    return row;
  }

  async deleteRoom(tenantId: string, id: string) {
    const [used] = await this.db.select({ id: timetableSlots.id }).from(timetableSlots).where(and(eq(timetableSlots.roomId, id), eq(timetableSlots.tenantId, tenantId))).limit(1);
    if (used) throw new ConflictException("This classroom is used on the timetable. Remove those slots first.");
    await this.db.delete(rooms).where(and(eq(rooms.id, id), eq(rooms.tenantId, tenantId)));
    return { ok: true };
  }

  async overview(tenantId: string) {
    const [classCount] = await this.db.select({ n: count() }).from(classes).where(eq(classes.tenantId, tenantId));
    const [teacherCount] = await this.db.select({ n: count() }).from(employees).where(and(eq(employees.tenantId, tenantId), eq(employees.status, "active")));
    const [subjectCount] = await this.db.select({ n: count() }).from(subjects).where(eq(subjects.tenantId, tenantId));
    const [roomCount] = await this.db.select({ n: count() }).from(rooms).where(and(eq(rooms.tenantId, tenantId), eq(rooms.status, "active")));
    const settings = await this.settings(tenantId);
    const periodRows = await this.periods(tenantId);
    const teaching = periodRows.filter((row) => row.status === "active" && row.kind === "teaching");
    const slots = await this.slotRows(tenantId);
    const days = settings.weekdays;
    const classRows = await this.db.select({ id: classes.id, name: classes.name }).from(classes).where(eq(classes.tenantId, tenantId)).orderBy(classes.name);
    const capacity = classRows.length * days.length * teaching.length;
    const conflicts = this.detectConflicts(slots);
    const byClass = classRows.map((classroom) => {
      const mine = slots.filter((slot) => slot.classId === classroom.id);
      return { id: classroom.id, name: classroom.name, scheduled: mine.length, capacity: days.length * teaching.length };
    });
    const teachers = await this.db.select({ id: employees.id, name: employees.name }).from(employees).where(and(eq(employees.tenantId, tenantId), eq(employees.status, "active")));
    const workload = teachers
      .map((person) => ({
        id: person.id,
        name: person.name,
        periods: slots.filter((slot) => slot.teacherId === person.id).length,
      }))
      .sort((a, b) => b.periods - a.periods)
      .slice(0, 8);
    const plans = await this.db
      .select({ id: timetablePlans.id, name: timetablePlans.name, status: timetablePlans.status, classId: timetablePlans.classId, updatedAt: timetablePlans.updatedAt })
      .from(timetablePlans)
      .where(eq(timetablePlans.tenantId, tenantId))
      .orderBy(desc(timetablePlans.updatedAt))
      .limit(8);
    return {
      totals: {
        classes: classCount?.n ?? 0,
        teachers: teacherCount?.n ?? 0,
        subjects: subjectCount?.n ?? 0,
        classrooms: roomCount?.n ?? 0,
        scheduled: slots.length,
        unassigned: Math.max(0, capacity - slots.length),
        conflicts: conflicts.length,
      },
      weekdays: days,
      periods: periodRows,
      classes: byClass,
      workload,
      conflicts,
      recent: plans,
      slots: slots.slice(0, 40),
    };
  }

  async slots(tenantId: string) {
    return this.slotRows(tenantId);
  }

  async listClassRoutines(tenantId: string) {
    const [slotRows, sectionRows] = await Promise.all([
      this.slotRows(tenantId),
      this.db
        .select({ id: academicSections.id, name: academicSections.name })
        .from(academicSections)
        .where(eq(academicSections.tenantId, tenantId)),
    ]);
    const sectionName = new Map(sectionRows.map((row) => [row.id, row.name.trim()]));
    const grouped = new Map<
      string,
      { classId: string; className: string; sectionId: string; sectionName: string; periodCount: number }
    >();
    for (const slot of slotRows) {
      const key = `${slot.classId}:${slot.sectionId}`;
      const current = grouped.get(key);
      if (current) {
        current.periodCount += 1;
        continue;
      }
      grouped.set(key, {
        classId: slot.classId,
        className: slot.className,
        sectionId: slot.sectionId,
        sectionName: sectionName.get(slot.sectionId) || "—",
        periodCount: 1,
      });
    }
    return [...grouped.values()].sort(
      (left, right) =>
        left.className.localeCompare(right.className, undefined, { numeric: true }) ||
        left.sectionName.localeCompare(right.sectionName, undefined, { numeric: true }),
    );
  }

  async addSlot(tenantId: string, body: Record<string, unknown>) {
    const draft = await this.validatedDraft(tenantId, body);
    await this.assertLiveConflicts(tenantId, draft);
    const [row] = await this.db.insert(timetableSlots).values({ tenantId, ...draft }).returning();
    return row;
  }

  async updateSlot(tenantId: string, id: string, body: Record<string, unknown>) {
    const [current] = await this.db.select().from(timetableSlots).where(and(eq(timetableSlots.id, id), eq(timetableSlots.tenantId, tenantId))).limit(1);
    if (!current) throw new NotFoundException("Timetable slot not found");
    const draft = await this.validatedDraft(tenantId, { ...current, ...body });
    await this.assertLiveConflicts(tenantId, draft, id);
    const [row] = await this.db
      .update(timetableSlots)
      .set(draft)
      .where(and(eq(timetableSlots.id, id), eq(timetableSlots.tenantId, tenantId)))
      .returning();
    return row;
  }

  async deleteSlot(tenantId: string, id: string) {
    await this.db.delete(timetableSlots).where(and(eq(timetableSlots.id, id), eq(timetableSlots.tenantId, tenantId)));
    return { ok: true };
  }

  async classTimetable(
    tenantId: string,
    classId: string,
    actor?: { id: string; role: string; studentId: string | null },
    sectionId?: string,
  ) {
    const classroom = await this.requireClass(tenantId, classId);
    await this.assertClassAccess(tenantId, classId, actor);
    const settings = await this.settings(tenantId);
    const periodRows = await this.periods(tenantId);
    const slots = (await this.slotRows(tenantId)).filter(
      (row) => row.classId === classId && (!sectionId?.trim() || row.sectionId === sectionId),
    );
    const staff = actor ? !["student", "parent", "teacher"].includes(actor.role) : true;
    const [plan] = staff
      ? await this.db
          .select()
          .from(timetablePlans)
          .where(and(eq(timetablePlans.tenantId, tenantId), eq(timetablePlans.classId, classId)))
          .orderBy(desc(timetablePlans.updatedAt))
          .limit(1)
      : [];
    return { name: classroom.name, classId, weekdays: settings.weekdays, periods: periodRows, slots, plan: plan ?? null };
  }

  async archivePlan(tenantId: string, body: Record<string, unknown>) {
    const classId = required(body.classId, "Class");
    await this.requireClass(tenantId, classId);
    await this.db
      .update(timetablePlans)
      .set({ status: "archived", updatedAt: new Date() })
      .where(and(eq(timetablePlans.tenantId, tenantId), eq(timetablePlans.classId, classId)));
    return { ok: true };
  }

  async teacherTimetable(tenantId: string, teacherId: string) {
    const teacher = await this.requireTeacher(tenantId, teacherId);
    const settings = await this.settings(tenantId);
    const periodRows = await this.periods(tenantId);
    const slots = (await this.slotRows(tenantId)).filter((row) => row.teacherId === teacherId);
    const byDay = settings.weekdays.map((day) => ({
      weekday: day,
      periods: slots.filter((slot) => slot.weekday === day).length,
    }));
    return {
      name: teacher.name,
      teacherId,
      weekdays: settings.weekdays,
      periods: periodRows,
      slots,
      weekly: slots.length,
      daily: byDay,
      free: Math.max(0, settings.weekdays.length * periodRows.filter((row) => row.kind === "teaching" && row.status === "active").length - slots.length),
    };
  }

  async roomTimetable(tenantId: string, roomId: string) {
    const room = await this.requireRoom(tenantId, roomId);
    const settings = await this.settings(tenantId);
    const periodRows = await this.periods(tenantId);
    const slots = (await this.slotRows(tenantId)).filter((row) => row.roomId === roomId);
    const teaching = periodRows.filter((row) => row.kind === "teaching" && row.status === "active");
    return {
      room,
      weekdays: settings.weekdays,
      periods: periodRows,
      slots,
      occupied: slots.length,
      available: Math.max(0, settings.weekdays.length * teaching.length - slots.length),
    };
  }

  async savePlan(tenantId: string, body: Record<string, unknown>) {
    const classId = required(body.classId, "Class");
    await this.requireClass(tenantId, classId);
    const payload = this.readPayload(body.payload);
    for (const item of payload) await this.validatedDraft(tenantId, { ...item, classId });
    const name = optionalText(body.name) || "Class timetable";
    const warnings = this.planWarnings(payload);
    const [existing] = await this.db
      .select({ id: timetablePlans.id })
      .from(timetablePlans)
      .where(and(eq(timetablePlans.tenantId, tenantId), eq(timetablePlans.classId, classId), eq(timetablePlans.status, "draft")))
      .limit(1);
    if (existing) {
      const [row] = await this.db
        .update(timetablePlans)
        .set({ name, payload, warnings, updatedAt: new Date() })
        .where(eq(timetablePlans.id, existing.id))
        .returning();
      return row;
    }
    const [row] = await this.db.insert(timetablePlans).values({ tenantId, classId, name, status: "draft", payload, warnings }).returning();
    return row;
  }

  async publishPlan(tenantId: string, body: Record<string, unknown>, actor?: { id: string; name: string }) {
    const classId = required(body.classId, "Class");
    await this.requireClass(tenantId, classId);
    const payload = this.readPayload(body.payload);
    const dup = this.planWarnings(payload);
    if (dup.length) throw new BadRequestException(dup[0]);
    const settings = await this.settings(tenantId);
    const sectionId = await this.resolveSectionId(tenantId, classId, body.sectionId ?? payload[0]?.sectionId);
    const drafts: Array<SlotDraft & { classId: string }> = [];
    for (const item of payload) {
      if (!settings.weekdays.includes(item.weekday)) throw new BadRequestException(`${item.weekday} is not a working day`);
      const period = await this.requirePeriod(tenantId, item.periodId);
      if (period.kind !== "teaching") throw new BadRequestException(`${period.name} is not a teaching period`);
      const draft = await this.validatedDraft(tenantId, { ...item, classId, sectionId: item.sectionId || sectionId });
      await this.assertLiveConflicts(tenantId, draft, undefined, { classId, sectionId });
      drafts.push(draft);
    }
    await this.db.transaction(async (tx) => {
      await tx
        .delete(timetableSlots)
        .where(and(eq(timetableSlots.tenantId, tenantId), eq(timetableSlots.classId, classId), eq(timetableSlots.sectionId, sectionId)));
      if (drafts.length) {
        await tx.insert(timetableSlots).values(drafts.map((item) => ({ tenantId, ...item })));
      }
      const [draft] = await tx
        .select({ id: timetablePlans.id })
        .from(timetablePlans)
        .where(and(eq(timetablePlans.tenantId, tenantId), eq(timetablePlans.classId, classId), eq(timetablePlans.status, "draft")))
        .limit(1);
      if (draft) {
        await tx
          .update(timetablePlans)
          .set({
            name: optionalText(body.name) || "Class timetable",
            payload,
            status: "published",
            publishedAt: new Date(),
            updatedAt: new Date(),
            warnings: [],
          })
          .where(eq(timetablePlans.id, draft.id));
      } else {
        await tx.insert(timetablePlans).values({
          tenantId,
          classId,
          name: optionalText(body.name) || "Class timetable",
          status: "published",
          payload,
          warnings: [],
          publishedAt: new Date(),
        });
      }
    });
    const classroom = await this.requireClass(tenantId, classId);
    if (actor) {
      await this.db.insert(auditEvents).values({
        tenantId,
        actorId: actor.id,
        actorName: actor.name,
        action: "timetable_published",
        detail: `Published timetable for ${classroom.name} with ${payload.length} periods.`,
      });
      await this.notifyPublish(tenantId, actor, classroom.name, classId, payload.length);
    }
    return this.classTimetable(tenantId, classId, undefined, sectionId);
  }

  async availability(tenantId: string, teacherId: string) {
    await this.requireTeacher(tenantId, teacherId);
    const settings = await this.settings(tenantId);
    const periodRows = (await this.periods(tenantId)).filter((row) => row.kind === "teaching" && row.status === "active");
    const rows = await this.db
      .select()
      .from(teacherAvailability)
      .where(and(eq(teacherAvailability.tenantId, tenantId), eq(teacherAvailability.teacherId, teacherId)));
    return { teacherId, weekdays: settings.weekdays, periods: periodRows, blocked: rows.filter((row) => !row.available) };
  }

  async saveAvailability(tenantId: string, body: Record<string, unknown>) {
    const teacherId = required(body.teacherId, "Teacher");
    await this.requireTeacher(tenantId, teacherId);
    const blocked = Array.isArray(body.blocked) ? body.blocked : [];
    await this.db.delete(teacherAvailability).where(and(eq(teacherAvailability.tenantId, tenantId), eq(teacherAvailability.teacherId, teacherId)));
    const values: Array<{ tenantId: string; teacherId: string; weekday: string; periodId: string; available: boolean }> = [];
    for (const item of blocked) {
      if (!item || typeof item !== "object") continue;
      const row = item as Record<string, unknown>;
      const weekday = required(row.weekday, "Weekday");
      const periodId = required(row.periodId, "Period");
      await this.requirePeriod(tenantId, periodId);
      values.push({ tenantId, teacherId, weekday, periodId, available: false });
    }
    if (values.length) await this.db.insert(teacherAvailability).values(values);
    return this.availability(tenantId, teacherId);
  }

  async duplicateClass(tenantId: string, body: Record<string, unknown>) {
    const fromClassId = required(body.fromClassId, "Source class");
    const toClassId = required(body.toClassId, "Target class");
    if (fromClassId === toClassId) throw new BadRequestException("Choose a different class to copy into");
    await this.requireClass(tenantId, fromClassId);
    await this.requireClass(tenantId, toClassId);
    const source = (await this.slotRows(tenantId)).filter((slot) => slot.classId === fromClassId);
    const [plan] = await this.db
      .select()
      .from(timetablePlans)
      .where(and(eq(timetablePlans.tenantId, tenantId), eq(timetablePlans.classId, fromClassId)))
      .orderBy(desc(timetablePlans.updatedAt))
      .limit(1);
    const raw = source.length ? source : (plan?.payload ?? []);
    const sourceSubjects = await this.db.select().from(subjects).where(and(eq(subjects.tenantId, tenantId), eq(subjects.classId, fromClassId)));
    const targetSubjects = await this.db.select().from(subjects).where(and(eq(subjects.tenantId, tenantId), eq(subjects.classId, toClassId)));
    const byName = new Map(targetSubjects.map((row) => [row.name.trim().toLowerCase(), row.id]));
    const warnings: string[] = [];
    const payload: SlotDraft[] = [];
    for (const item of raw) {
      const sourceSubject = sourceSubjects.find((row) => row.id === item.subjectId);
      const mapped = sourceSubject ? byName.get(sourceSubject.name.trim().toLowerCase()) : undefined;
      if (!mapped) {
        warnings.push(`${sourceSubject?.name ?? "A subject"} is not on the target class.`);
        continue;
      }
      payload.push({
        weekday: item.weekday,
        periodId: item.periodId,
        roomId: item.roomId,
        subjectId: mapped,
        teacherId: item.teacherId,
        sectionId: "sectionId" in item && typeof item.sectionId === "string" ? item.sectionId : "",
      });
    }
    if (!payload.length) throw new BadRequestException(warnings[0] || "Nothing could be copied. Match subject names on the target class first.");
    const saved = await this.savePlan(tenantId, {
      classId: toClassId,
      name: optionalText(body.name) || "Copied timetable",
      payload,
    });
    return { plan: saved, warnings: [...new Set(warnings)], slots: payload };
  }

  async generate(tenantId: string, body: Record<string, unknown>) {
    const classId = required(body.classId, "Class");
    await this.requireClass(tenantId, classId);
    const sectionId = await this.resolveSectionId(tenantId, classId, body.sectionId);
    const settings = await this.settings(tenantId);
    const days = settings.weekdays;
    const periodRows = (await this.periods(tenantId)).filter((row) => row.status === "active");
    const teaching = periodRows.filter((row) => row.kind === "teaching");
    const roomRows = (await this.rooms(tenantId)).filter((row) => row.status === "active");
    if (!days.length) throw new BadRequestException("Configure working days first");
    if (!teaching.length) throw new BadRequestException("Add teaching periods before generating");
    if (!roomRows.length) throw new BadRequestException("Add a classroom before generating");
    const loads = Array.isArray(body.loads) ? body.loads : [];
    if (!loads.length) throw new BadRequestException("Add subject frequency and teachers");
    const published = await this.slotRows(tenantId);
    const other = published.filter((slot) => slot.classId !== classId || slot.sectionId !== sectionId);
    const busy = new Set(other.map((slot) => `${slot.weekday}|${slot.periodId}|${slot.teacherId}`));
    const roomBusy = new Set(other.map((slot) => `${slot.weekday}|${slot.periodId}|${slot.roomId}`));
    const availability = await this.db.select().from(teacherAvailability).where(eq(teacherAvailability.tenantId, tenantId));
    const blocked = new Set(
      availability.filter((row) => !row.available).map((row) => `${row.teacherId}|${row.weekday}|${row.periodId}`),
    );
    const placed: SlotDraft[] = [];
    const unscheduled: Array<{ subjectId: string; teacherId: string; remaining: number; reason: string }> = [];
    const warnings: string[] = [];
    const cells = days.flatMap((weekday) => teaching.map((period) => ({ weekday, periodId: period.id, sortOrder: period.sortOrder })));

    for (const item of loads) {
      if (!item || typeof item !== "object") continue;
      const subjectId = required((item as { subjectId?: unknown }).subjectId, "Subject");
      const teacherId = required((item as { teacherId?: unknown }).teacherId, "Teacher");
      const weekly = Math.max(1, Number((item as { weekly?: unknown }).weekly) || 1);
      const preferredRoom = typeof (item as { roomId?: unknown }).roomId === "string" ? (item as { roomId: string }).roomId : "";
      const subject = await this.requireSubject(tenantId, subjectId);
      if (subject.classId !== classId) throw new BadRequestException(`${subject.name} is not on this class`);
      await this.requireTeacher(tenantId, teacherId);
      let remaining = weekly;
      while (remaining > 0) {
        const open = cells.filter((cell) => {
          if (placed.some((slot) => slot.weekday === cell.weekday && slot.periodId === cell.periodId)) return false;
          if (blocked.has(`${teacherId}|${cell.weekday}|${cell.periodId}`)) return false;
          if (busy.has(`${cell.weekday}|${cell.periodId}|${teacherId}`)) return false;
          const sameDay = placed.filter((slot) => slot.teacherId === teacherId && slot.weekday === cell.weekday);
          const prev = teaching.find((period) => period.sortOrder === cell.sortOrder - 1);
          if (prev && sameDay.some((slot) => slot.periodId === prev.id) && sameDay.length >= 2) return false;
          return Boolean(this.pickRoom(roomRows, preferredRoom, cell, placed, roomBusy));
        });
        if (!open.length) break;
        open.sort((a, b) => {
          const score = (cell: typeof a) =>
            placed.filter((slot) => slot.weekday === cell.weekday && slot.subjectId === subjectId).length * 20 +
            placed.filter((slot) => slot.weekday === cell.weekday && slot.teacherId === teacherId).length * 10;
          return score(a) - score(b);
        });
        const cell = open[0];
        const roomId = this.pickRoom(roomRows, preferredRoom, cell, placed, roomBusy);
        if (!roomId) break;
        placed.push({ weekday: cell.weekday, periodId: cell.periodId, roomId, subjectId, teacherId, sectionId });
        remaining -= 1;
      }
      if (remaining > 0) {
        unscheduled.push({
          subjectId,
          teacherId,
          remaining,
          reason: `${subject.name}: could not place ${remaining} of ${weekly} period(s) without a teacher, class, room, or availability clash.`,
        });
      }
    }
    if (unscheduled.length) warnings.push(`${unscheduled.length} subject load(s) could not be fully scheduled.`);
    const name = optionalText(body.name) || "Generated timetable";
    const plan = await this.savePlan(tenantId, { classId, name, payload: placed });
    return { plan, slots: placed, unscheduled, warnings, weekdays: days, periods: periodRows };
  }

  async copyDay(tenantId: string, body: Record<string, unknown>) {
    const classId = required(body.classId, "Class");
    const from = required(body.from, "Source day");
    const to = required(body.to, "Target day");
    if (from === to) throw new BadRequestException("Choose two different days");
    await this.requireClass(tenantId, classId);
    const sectionId = await this.resolveSectionId(tenantId, classId, body.sectionId);
    const settings = await this.settings(tenantId);
    if (!settings.weekdays.includes(to)) throw new BadRequestException(`${to} is not a working day`);
    const slots = (await this.slotRows(tenantId)).filter(
      (slot) => slot.classId === classId && slot.sectionId === sectionId && slot.weekday === from,
    );
    const payload: SlotDraft[] = slots.map((slot) => ({
      weekday: to,
      periodId: slot.periodId,
      roomId: slot.roomId,
      sectionId: slot.sectionId,
      subjectId: slot.subjectId,
      teacherId: slot.teacherId,
    }));
    return { from, to, payload };
  }

  async substitutions(tenantId: string, onDate?: string) {
    const rows = await this.db
      .select()
      .from(timetableSubstitutions)
      .where(onDate ? and(eq(timetableSubstitutions.tenantId, tenantId), eq(timetableSubstitutions.onDate, onDate)) : eq(timetableSubstitutions.tenantId, tenantId))
      .orderBy(desc(timetableSubstitutions.createdAt));
    const slots = await this.slotRows(tenantId);
    return rows.map((row) => ({ ...row, slot: slots.find((slot) => slot.id === row.slotId) ?? null }));
  }

  async affectedSlots(tenantId: string, teacherId: string, onDate: string) {
    await this.requireTeacher(tenantId, teacherId);
    const weekday = this.weekdayFromDate(onDate);
    const settings = await this.settings(tenantId);
    if (!settings.weekdays.includes(weekday)) throw new BadRequestException(`${weekday} is not a working day`);
    const slots = (await this.slotRows(tenantId)).filter((slot) => slot.teacherId === teacherId && slot.weekday === weekday);
    const subs = await this.substitutions(tenantId, onDate);
    return { weekday, slots, substitutions: subs.filter((row) => row.absentTeacherId === teacherId) };
  }

  async addSubstitution(tenantId: string, body: Record<string, unknown>, actorId?: string | null) {
    const slotId = required(body.slotId, "Period");
    const replacementTeacherId = required(body.replacementTeacherId, "Replacement teacher");
    const onDate = required(body.onDate, "Date");
    const [slot] = await this.db.select().from(timetableSlots).where(and(eq(timetableSlots.id, slotId), eq(timetableSlots.tenantId, tenantId))).limit(1);
    if (!slot) throw new NotFoundException("Timetable slot not found");
    if (replacementTeacherId === slot.teacherId) throw new BadRequestException("Choose a different replacement teacher");
    await this.requireTeacher(tenantId, replacementTeacherId);
    const weekday = this.weekdayFromDate(onDate);
    if (weekday !== slot.weekday) throw new BadRequestException("That date does not match the slot weekday");
    const [busy] = await this.db
      .select({ id: timetableSlots.id })
      .from(timetableSlots)
      .where(and(eq(timetableSlots.tenantId, tenantId), eq(timetableSlots.weekday, slot.weekday), eq(timetableSlots.periodId, slot.periodId), eq(timetableSlots.teacherId, replacementTeacherId)))
      .limit(1);
    if (busy) throw new ConflictException("The replacement teacher already teaches in this period.");
    const [row] = await this.db
      .insert(timetableSubstitutions)
      .values({
        tenantId,
        slotId,
        absentTeacherId: slot.teacherId,
        replacementTeacherId,
        onDate,
        reason: optionalText(body.reason),
        createdBy: actorId ?? null,
      })
      .returning();
    return row;
  }

  async deleteSubstitution(tenantId: string, id: string) {
    await this.db.delete(timetableSubstitutions).where(and(eq(timetableSubstitutions.id, id), eq(timetableSubstitutions.tenantId, tenantId)));
    return { ok: true };
  }

  private async slotRows(tenantId: string) {
    return this.db
      .select({
        id: timetableSlots.id,
        weekday: timetableSlots.weekday,
        periodId: timetableSlots.periodId,
        roomId: timetableSlots.roomId,
        classId: timetableSlots.classId,
        sectionId: timetableSlots.sectionId,
        subjectId: timetableSlots.subjectId,
        teacherId: timetableSlots.teacherId,
        periodName: periods.name,
        periodKind: periods.kind,
        startsAt: periods.startsAt,
        endsAt: periods.endsAt,
        roomName: rooms.name,
        roomType: rooms.roomType,
        className: classes.name,
        subjectName: subjects.name,
        teacherName: employees.name,
      })
      .from(timetableSlots)
      .innerJoin(periods, eq(periods.id, timetableSlots.periodId))
      .innerJoin(rooms, eq(rooms.id, timetableSlots.roomId))
      .innerJoin(classes, eq(classes.id, timetableSlots.classId))
      .innerJoin(subjects, eq(subjects.id, timetableSlots.subjectId))
      .innerJoin(employees, eq(employees.id, timetableSlots.teacherId))
      .where(eq(timetableSlots.tenantId, tenantId))
      .orderBy(periods.sortOrder);
  }

  private async resolveSectionId(tenantId: string, classId: string, value: unknown) {
    const requested = typeof value === "string" ? value.trim() : "";
    if (requested) {
      const [section] = await this.db
        .select({ id: academicSections.id })
        .from(academicSections)
        .where(and(eq(academicSections.id, requested), eq(academicSections.tenantId, tenantId)))
        .limit(1);
      if (!section) throw new BadRequestException("Section is required");
      await this.db
        .insert(classSectionAssignments)
        .values({ tenantId, classId, sectionId: requested })
        .onConflictDoNothing({ target: [classSectionAssignments.classId, classSectionAssignments.sectionId] });
      return requested;
    }
    const [link] = await this.db
      .select({ sectionId: classSectionAssignments.sectionId })
      .from(classSectionAssignments)
      .where(and(eq(classSectionAssignments.tenantId, tenantId), eq(classSectionAssignments.classId, classId)))
      .limit(1);
    if (!link) throw new BadRequestException("Attach a section to this class first");
    return link.sectionId;
  }

  private async validatedDraft(tenantId: string, body: Record<string, unknown>): Promise<SlotDraft & { classId: string }> {
    const weekday = required(body.weekday, "Weekday");
    if (!weekdays.includes(weekday as (typeof weekdays)[number])) throw new BadRequestException("Choose a weekday");
    const settings = await this.settings(tenantId);
    if (!settings.weekdays.includes(weekday)) throw new BadRequestException(`${weekday} is not a working day`);
    const periodId = required(body.periodId, "Period");
    const roomId = required(body.roomId, "Room");
    const classId = required(body.classId, "Class");
    const subjectId = required(body.subjectId, "Subject");
    const teacherId = required(body.teacherId, "Teacher");
    const sectionId = await this.resolveSectionId(tenantId, classId, body.sectionId);
    const period = await this.requirePeriod(tenantId, periodId);
    if (period.status === "inactive") throw new BadRequestException("That period is inactive");
    if (period.kind !== "teaching") throw new BadRequestException("Breaks, lunch, and assembly cannot take a class");
    const room = await this.requireRoom(tenantId, roomId);
    if (room.status === "inactive") throw new BadRequestException("That classroom is inactive");
    const subject = await this.requireSubject(tenantId, subjectId);
    if (subject.classId !== classId) throw new BadRequestException("That subject is not on this class");
    await this.requireTeacher(tenantId, teacherId);
    return { weekday, periodId, roomId, classId, sectionId, subjectId, teacherId };
  }

  private async assertLiveConflicts(
    tenantId: string,
    draft: SlotDraft & { classId: string },
    ignoreId?: string,
    replacing?: { classId: string; sectionId: string },
  ) {
    const samePeriod = and(eq(timetableSlots.tenantId, tenantId), eq(timetableSlots.weekday, draft.weekday), eq(timetableSlots.periodId, draft.periodId));
    const extra = ignoreId ? ne(timetableSlots.id, ignoreId) : undefined;
    const skipReplacing = replacing
      ? or(ne(timetableSlots.classId, replacing.classId), ne(timetableSlots.sectionId, replacing.sectionId))
      : undefined;
    const roomWhere = [samePeriod, eq(timetableSlots.roomId, draft.roomId), extra, skipReplacing].filter((item): item is SQL => Boolean(item));
    const [roomClash] = await this.db.select({ id: timetableSlots.id }).from(timetableSlots).where(and(...roomWhere)).limit(1);
    if (roomClash) throw new ConflictException("This classroom is already booked for that period.");
    const classWhere = [samePeriod, eq(timetableSlots.classId, draft.classId), eq(timetableSlots.sectionId, draft.sectionId), extra].filter(
      (item): item is SQL => Boolean(item),
    );
    const [classClash] = await this.db.select({ id: timetableSlots.id }).from(timetableSlots).where(and(...classWhere)).limit(1);
    if (classClash && !replacing) throw new ConflictException("This class section already has a subject in that period.");
    const teacherWhere = [samePeriod, eq(timetableSlots.teacherId, draft.teacherId), extra, skipReplacing].filter((item): item is SQL => Boolean(item));
    const [teacherClash] = await this.db.select({ id: timetableSlots.id }).from(timetableSlots).where(and(...teacherWhere)).limit(1);
    if (teacherClash) throw new ConflictException("This teacher is already booked for that period.");
  }

  private detectConflicts(slots: Array<{ id: string; weekday: string; periodId: string; roomId: string; classId: string; sectionId: string; teacherId: string; periodName: string; className: string; teacherName: string; roomName: string }>) {
    const conflicts: string[] = [];
    const seen = new Map<string, string>();
    for (const slot of slots) {
      for (const [key, label] of [
        [`c:${slot.weekday}:${slot.periodId}:${slot.classId}:${slot.sectionId}`, `${slot.className} has two subjects in ${slot.weekday} ${slot.periodName}`],
        [`t:${slot.weekday}:${slot.periodId}:${slot.teacherId}`, `${slot.teacherName} is double-booked on ${slot.weekday} ${slot.periodName}`],
        [`r:${slot.weekday}:${slot.periodId}:${slot.roomId}`, `${slot.roomName} is double-booked on ${slot.weekday} ${slot.periodName}`],
      ] as const) {
        if (seen.has(key)) conflicts.push(label);
        else seen.set(key, slot.id);
      }
    }
    return [...new Set(conflicts)];
  }

  private readPayload(value: unknown): SlotDraft[] {
    if (!Array.isArray(value)) return [];
    return value.map((item) => {
      if (!item || typeof item !== "object") throw new BadRequestException("Invalid timetable payload");
      const row = item as Record<string, unknown>;
      return {
        weekday: required(row.weekday, "Weekday"),
        periodId: required(row.periodId, "Period"),
        roomId: required(row.roomId, "Room"),
        subjectId: required(row.subjectId, "Subject"),
        teacherId: required(row.teacherId, "Teacher"),
        sectionId: typeof row.sectionId === "string" ? row.sectionId : "",
      };
    });
  }

  private planWarnings(payload: SlotDraft[]) {
    const warnings: string[] = [];
    const keys = new Set<string>();
    for (const item of payload) {
      const key = `${item.sectionId}|${item.weekday}|${item.periodId}`;
      if (keys.has(key)) warnings.push(`Duplicate period on ${item.weekday}.`);
      keys.add(key);
    }
    return warnings;
  }

  private pickRoom(
    roomRows: Array<{ id: string }>,
    preferred: string,
    cell: { weekday: string; periodId: string },
    placed: SlotDraft[],
    roomBusy: Set<string>,
  ) {
    const used = new Set([
      ...placed.filter((slot) => slot.weekday === cell.weekday && slot.periodId === cell.periodId).map((slot) => slot.roomId),
      ...[...roomBusy].filter((key) => key.startsWith(`${cell.weekday}|${cell.periodId}|`)).map((key) => key.split("|")[2]),
    ]);
    if (preferred && !used.has(preferred)) return preferred;
    return roomRows.find((room) => !used.has(room.id))?.id ?? null;
  }

  private weekdayFromDate(value: string) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new BadRequestException("Choose a valid date");
    const date = new Date(`${value}T00:00:00`);
    const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    return names[date.getDay()] ?? "Monday";
  }

  private assertKind(value: unknown) {
    if (value === undefined || value === "") return;
    if (typeof value !== "string" || !PERIOD_KINDS.includes(value as (typeof PERIOD_KINDS)[number])) {
      throw new BadRequestException("Choose a valid period type");
    }
  }

  private assertRoomType(value: unknown) {
    if (value === undefined || value === "") return;
    if (typeof value !== "string" || !ROOM_TYPES.includes(value as (typeof ROOM_TYPES)[number])) {
      throw new BadRequestException("Choose a valid room type");
    }
  }

  private assertTimeRange(start: string, end: string) {
    if (end <= start) throw new BadRequestException("End time must be after start time");
    return end;
  }

  private async notifyPublish(
    tenantId: string,
    actor: { id: string; name: string },
    className: string,
    classId: string,
    count: number,
  ) {
    const body = `The ${className} timetable is published (${count} periods). Students and teachers can now view it.`;
    await this.postNotice(tenantId, actor, "class", classId, className, body);
    await this.postNotice(tenantId, actor, "all_teachers", null, "All Teachers", body);
  }

  private async postNotice(
    tenantId: string,
    actor: { id: string; name: string },
    audience: "class" | "all_teachers",
    classId: string | null,
    title: string,
    body: string,
  ) {
    const rows = await this.db
      .select()
      .from(chats)
      .where(and(eq(chats.tenantId, tenantId), eq(chats.audience, audience), isNull(chats.archivedAt)));
    let chat = rows.find((row) => row.classId === classId && !row.studentId && !row.employeeId);
    if (!chat) {
      const [created] = await this.db
        .insert(chats)
        .values({ tenantId, title, audience, classId, createdBy: actor.id })
        .returning();
      chat = created;
    }
    if (!chat) return;
    await this.db.insert(chatMessages).values({
      tenantId,
      chatId: chat.id,
      senderUserId: actor.id,
      senderName: actor.name,
      body,
    });
    await this.db.update(chats).set({ updatedAt: new Date(), archivedAt: null }).where(eq(chats.id, chat.id));
  }

  private async assertClassAccess(tenantId: string, classId: string, actor?: { id: string; role: string; studentId: string | null }) {
    if (!actor || (actor.role !== "student" && actor.role !== "parent")) return;
    if (actor.role === "student") {
      if (!actor.studentId) throw new ForbiddenException("Your class timetable is not available.");
      const [row] = await this.db
        .select({ classId: students.classId })
        .from(students)
        .where(and(eq(students.id, actor.studentId), eq(students.tenantId, tenantId)))
        .limit(1);
      if (!row || row.classId !== classId) throw new ForbiddenException("You can only view your own class timetable.");
      return;
    }
    const links = await this.db
      .select({ classId: students.classId })
      .from(parentStudents)
      .innerJoin(students, eq(students.id, parentStudents.studentId))
      .where(and(eq(parentStudents.userId, actor.id), eq(students.tenantId, tenantId)));
    if (!links.some((row) => row.classId === classId)) throw new ForbiddenException("You can only view your child's class timetable.");
  }

  private async requirePeriod(tenantId: string, id: string) {
    const [row] = await this.db.select().from(periods).where(and(eq(periods.id, id), eq(periods.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Period not found");
    return row;
  }

  private async requireRoom(tenantId: string, id: string) {
    const [row] = await this.db.select().from(rooms).where(and(eq(rooms.id, id), eq(rooms.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Classroom not found");
    return row;
  }

  private async requireClass(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: classes.id, name: classes.name }).from(classes).where(and(eq(classes.id, id), eq(classes.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Class not found.");
    return row;
  }

  private async requireSubject(tenantId: string, id: string) {
    const [row] = await this.db.select().from(subjects).where(and(eq(subjects.id, id), eq(subjects.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Subject not found");
    return row;
  }

  private async requireTeacher(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: employees.id, name: employees.name }).from(employees).where(and(eq(employees.id, id), eq(employees.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Teacher not found");
    return row;
  }
}
