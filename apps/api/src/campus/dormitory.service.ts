import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { dormitories, dormitoryRooms, dormitoryTypes, type Database } from "@nepatronix/db";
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

function money(value: unknown, label: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new BadRequestException(`${label} is required`);
  return parsed.toFixed(2);
}

function unique(error: unknown) {
  const code = (error as { code?: string; cause?: { code?: string } }).code ?? (error as { cause?: { code?: string } }).cause?.code;
  return code === "23505";
}

@Injectable()
export class DormitoryService {
  constructor(@Inject(DB) private readonly db: Database) {}

  listTypes(tenantId: string) {
    return this.db
      .select({
        id: dormitoryTypes.id,
        name: dormitoryTypes.name,
        description: dormitoryTypes.description,
      })
      .from(dormitoryTypes)
      .where(eq(dormitoryTypes.tenantId, tenantId))
      .orderBy(dormitoryTypes.name);
  }

  async saveType(tenantId: string, body: Record<string, unknown>, id?: string) {
    const values = {
      name: required(body.name, "Room type"),
      description: optional(body.description),
    };
    try {
      if (id) {
        await this.requireType(tenantId, id);
        await this.db.update(dormitoryTypes).set(values).where(eq(dormitoryTypes.id, id));
        return (await this.listTypes(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(dormitoryTypes).values({ tenantId, ...values }).returning({ id: dormitoryTypes.id });
      return (await this.listTypes(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That room type already exists.");
      throw error;
    }
  }

  async deleteType(tenantId: string, id: string) {
    await this.requireType(tenantId, id);
    const [dorm] = await this.db.select({ id: dormitories.id }).from(dormitories).where(and(eq(dormitories.tenantId, tenantId), eq(dormitories.typeId, id))).limit(1);
    const [room] = await this.db
      .select({ id: dormitoryRooms.id })
      .from(dormitoryRooms)
      .where(and(eq(dormitoryRooms.tenantId, tenantId), eq(dormitoryRooms.typeId, id)))
      .limit(1);
    if (dorm || room) throw new ConflictException("This type is used by a dormitory or room.");
    await this.db.delete(dormitoryTypes).where(and(eq(dormitoryTypes.id, id), eq(dormitoryTypes.tenantId, tenantId)));
    return { ok: true };
  }

  listDormitories(tenantId: string) {
    return this.db
      .select({
        id: dormitories.id,
        name: dormitories.name,
        address: dormitories.address,
        intake: dormitories.intake,
        description: dormitories.description,
        typeId: dormitories.typeId,
        typeName: dormitoryTypes.name,
      })
      .from(dormitories)
      .leftJoin(dormitoryTypes, eq(dormitoryTypes.id, dormitories.typeId))
      .where(eq(dormitories.tenantId, tenantId))
      .orderBy(dormitories.name);
  }

  async saveDormitory(tenantId: string, body: Record<string, unknown>, id?: string) {
    const typeId = required(body.typeId, "Type");
    await this.requireType(tenantId, typeId);
    const values = {
      name: required(body.name, "Dormitory name"),
      typeId,
      address: required(body.address, "Address"),
      intake: wholeNumber(body.intake, "Intake", 1),
      description: optional(body.description),
    };
    try {
      if (id) {
        await this.requireDormitory(tenantId, id);
        await this.db.update(dormitories).set(values).where(eq(dormitories.id, id));
        return (await this.listDormitories(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(dormitories).values({ tenantId, ...values }).returning({ id: dormitories.id });
      return (await this.listDormitories(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That dormitory already exists.");
      throw error;
    }
  }

  async deleteDormitory(tenantId: string, id: string) {
    await this.requireDormitory(tenantId, id);
    const [room] = await this.db.select({ id: dormitoryRooms.id }).from(dormitoryRooms).where(eq(dormitoryRooms.dormitoryId, id)).limit(1);
    if (room) throw new ConflictException("Remove rooms in this dormitory first.");
    await this.db.delete(dormitories).where(and(eq(dormitories.id, id), eq(dormitories.tenantId, tenantId)));
    return { ok: true };
  }

  listRooms(tenantId: string) {
    return this.db
      .select({
        id: dormitoryRooms.id,
        name: dormitoryRooms.name,
        capacity: dormitoryRooms.capacity,
        costPerBed: dormitoryRooms.costPerBed,
        description: dormitoryRooms.description,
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
    const dormitoryId = required(body.dormitoryId, "Dormitory");
    const typeId = required(body.typeId, "Type");
    await this.requireDormitory(tenantId, dormitoryId);
    await this.requireType(tenantId, typeId);
    const values = {
      name: required(body.name ?? body.roomNumber, "Room number"),
      dormitoryId,
      typeId,
      capacity: wholeNumber(body.capacity ?? body.beds, "Number of bed", 1),
      costPerBed: money(body.costPerBed, "Cost per bed"),
      description: optional(body.description),
    };
    try {
      if (id) {
        await this.requireRoom(tenantId, id);
        await this.db.update(dormitoryRooms).set(values).where(eq(dormitoryRooms.id, id));
        return (await this.listRooms(tenantId)).find((row) => row.id === id);
      }
      const [row] = await this.db.insert(dormitoryRooms).values({ tenantId, ...values }).returning({ id: dormitoryRooms.id });
      return (await this.listRooms(tenantId)).find((item) => item.id === row.id);
    } catch (error) {
      if (error instanceof NotFoundException) throw error;
      if (unique(error)) throw new ConflictException("That room already exists in the dormitory.");
      throw error;
    }
  }

  async deleteRoom(tenantId: string, id: string) {
    await this.requireRoom(tenantId, id);
    await this.db.delete(dormitoryRooms).where(and(eq(dormitoryRooms.id, id), eq(dormitoryRooms.tenantId, tenantId)));
    return { ok: true };
  }

  private async requireType(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: dormitoryTypes.id })
      .from(dormitoryTypes)
      .where(and(eq(dormitoryTypes.id, id), eq(dormitoryTypes.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Room type not found");
    return row;
  }

  private async requireDormitory(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: dormitories.id })
      .from(dormitories)
      .where(and(eq(dormitories.id, id), eq(dormitories.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Dormitory not found");
    return row;
  }

  private async requireRoom(tenantId: string, id: string) {
    const [row] = await this.db
      .select({ id: dormitoryRooms.id })
      .from(dormitoryRooms)
      .where(and(eq(dormitoryRooms.id, id), eq(dormitoryRooms.tenantId, tenantId)))
      .limit(1);
    if (!row) throw new NotFoundException("Room not found");
    return row;
  }
}
