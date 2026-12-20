import { BadRequestException, ConflictException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import { employees, routeAssignments, routeStops, routes, trips, vehicles, type Database } from "@nepatronix/db";
import { and, asc, eq, ne } from "drizzle-orm";
import { DB } from "../db/db.module";
import { PlanService } from "../plan/plan.service";

const types = ["bus", "van", "other"] as const;

function required(value: unknown, label: string) {
  if (typeof value !== "string" || value.trim().length === 0) throw new BadRequestException(`${label} is required`);
  return value.trim();
}

function numberValue(value: unknown, label: string) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new BadRequestException(`${label} must be a number`);
  return parsed;
}

function unique(error: unknown) {
  const cause = (error as { cause?: { code?: string; constraint?: string } }).cause;
  return cause?.code === "23505" || (error as { code?: string }).code === "23505";
}

function uniqueVehicleAssign(error: unknown) {
  const constraint =
    (error as { cause?: { constraint?: string }; constraint?: string }).cause?.constraint ?? (error as { constraint?: string }).constraint ?? "";
  return constraint.includes("routes_tenant_vehicle");
}

@Injectable()
export class TransportService {
  constructor(
    @Inject(DB) private readonly db: Database,
    private readonly plan: PlanService,
  ) {}

  async listVehicles(tenantId: string) {
    const [rows, drivers] = await Promise.all([
      this.db
        .select({
          id: vehicles.id,
          plate: vehicles.plate,
          model: vehicles.name,
          yearMade: vehicles.yearMade,
          note: vehicles.note,
          licenseNumber: vehicles.licenseNumber,
          driverId: vehicles.driverId,
          driverName: employees.name,
          driverPhone: employees.phone,
        })
        .from(vehicles)
        .leftJoin(employees, eq(vehicles.driverId, employees.id))
        .where(eq(vehicles.tenantId, tenantId))
        .orderBy(asc(vehicles.createdAt), asc(vehicles.plate)),
      this.db
        .select({ id: employees.id, name: employees.name, phone: employees.phone })
        .from(employees)
        .where(and(eq(employees.tenantId, tenantId), eq(employees.status, "active")))
        .orderBy(asc(employees.name)),
    ]);
    return {
      vehicles: rows.map((row) => ({
        id: row.id,
        plate: row.plate,
        model: row.model,
        yearMade: row.yearMade,
        note: row.note,
        driverId: row.driverId,
        driverName: row.driverName,
        driverLicense: row.licenseNumber,
        phone: row.driverPhone,
      })),
      drivers,
    };
  }

  async saveVehicle(tenantId: string, body: Record<string, unknown>, id?: string) {
    const plate = required(body.plate ?? body.vehicleNumber, "Vehicle number");
    const name = required(body.name ?? body.model, "Vehicle model");
    const typeRaw = typeof body.type === "string" && body.type ? body.type : "bus";
    if (!types.includes(typeRaw as (typeof types)[number])) throw new BadRequestException("Choose a vehicle type");
    const capacity = body.capacity === undefined || body.capacity === "" ? 30 : numberValue(body.capacity, "Capacity");
    if (capacity < 1) throw new BadRequestException("Capacity must be at least 1");
    const driverId = typeof body.driverId === "string" && body.driverId.trim() ? body.driverId.trim() : null;
    if (driverId) await this.requireDriver(tenantId, driverId);
    const yearMade = optionalYear(body.yearMade);
    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;
    const licenseNumber = typeof body.licenseNumber === "string" && body.licenseNumber.trim() ? body.licenseNumber.trim() : typeof body.driverLicense === "string" && body.driverLicense.trim() ? body.driverLicense.trim() : null;
    const trackerId = typeof body.trackerId === "string" && body.trackerId.trim() ? body.trackerId.trim() : null;
    try {
      if (id) {
        const [existing] = await this.db.select({ id: vehicles.id }).from(vehicles).where(and(eq(vehicles.id, id), eq(vehicles.tenantId, tenantId))).limit(1);
        if (!existing) throw new NotFoundException("Vehicle not found");
        await this.db
          .update(vehicles)
          .set({
            plate,
            name,
            yearMade,
            note,
            licenseNumber,
            driverId,
            ...(body.type ? { type: typeRaw as (typeof types)[number] } : {}),
            ...(body.capacity !== undefined && body.capacity !== "" ? { capacity } : {}),
            ...(body.trackerId !== undefined ? { trackerId } : {}),
          })
          .where(eq(vehicles.id, id));
        return { id };
      }
      await this.plan.assertVehicle(tenantId);
      const [row] = await this.db
        .insert(vehicles)
        .values({
          tenantId,
          name,
          plate,
          type: typeRaw as (typeof types)[number],
          capacity,
          trackerId,
          yearMade,
          note,
          licenseNumber,
          driverId,
        })
        .returning({ id: vehicles.id });
      return row;
    } catch (error) {
      if (unique(error)) throw new ConflictException("This vehicle number or tracker is already used.");
      throw error;
    }
  }

  async deleteVehicle(tenantId: string, id: string) {
    const [existing] = await this.db.select({ id: vehicles.id }).from(vehicles).where(and(eq(vehicles.id, id), eq(vehicles.tenantId, tenantId))).limit(1);
    if (!existing) throw new NotFoundException("Vehicle not found");
    const [trip] = await this.db.select({ id: trips.id }).from(trips).where(and(eq(trips.tenantId, tenantId), eq(trips.vehicleId, id))).limit(1);
    if (trip) throw new BadRequestException("This vehicle has trips. Remove them first.");
    await this.db.update(routes).set({ vehicleId: null }).where(and(eq(routes.tenantId, tenantId), eq(routes.vehicleId, id)));
    await this.db.delete(vehicles).where(and(eq(vehicles.id, id), eq(vehicles.tenantId, tenantId)));
    return { ok: true };
  }

  async listRoutes(tenantId: string) {
    const rows = await this.db
      .select({
        id: routes.id,
        name: routes.name,
        fare: routes.fare,
        vehicleId: routes.vehicleId,
        vehiclePlate: vehicles.plate,
      })
      .from(routes)
      .leftJoin(vehicles, eq(routes.vehicleId, vehicles.id))
      .where(eq(routes.tenantId, tenantId))
      .orderBy(asc(routes.createdAt), asc(routes.name));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      fare: row.fare,
      vehicleId: row.vehicleId,
      vehiclePlate: row.vehiclePlate,
    }));
  }

  async saveRoute(tenantId: string, body: Record<string, unknown>, id?: string) {
    const vehicleId = typeof body.vehicleId === "string" && body.vehicleId.trim() ? body.vehicleId.trim() : null;
    if (vehicleId) await this.requireVehicle(tenantId, vehicleId);
    if (vehicleId) {
      const filters = [eq(routes.tenantId, tenantId), eq(routes.vehicleId, vehicleId)];
      if (id) filters.push(ne(routes.id, id));
      const [taken] = await this.db.select({ id: routes.id }).from(routes).where(and(...filters)).limit(1);
      if (taken) throw new ConflictException("This vehicle is already assigned to another route.");
    }
    const driverId = typeof body.driverId === "string" && body.driverId.trim() ? body.driverId.trim() : null;
    if (driverId) await this.requireDriver(tenantId, driverId);
    try {
      if (id) {
        const [existing] = await this.db.select({ id: routes.id }).from(routes).where(and(eq(routes.id, id), eq(routes.tenantId, tenantId))).limit(1);
        if (!existing) throw new NotFoundException("Route not found");
        const name = body.name !== undefined || body.title !== undefined ? required(body.name ?? body.title, "Route title") : undefined;
        await this.db
          .update(routes)
          .set({
            ...(name ? { name } : {}),
            ...(body.fare !== undefined && body.fare !== "" ? { fare: moneyValue(body.fare, "Fare") } : {}),
            ...(body.vehicleId !== undefined ? { vehicleId } : {}),
            ...(body.driverId !== undefined ? { driverId } : {}),
          })
          .where(eq(routes.id, id));
        return { id };
      }
      const name = required(body.name ?? body.title, "Route title");
      const [row] = await this.db
        .insert(routes)
        .values({ tenantId, name, fare: moneyValue(body.fare, "Fare", "0.00"), vehicleId, driverId })
        .returning({ id: routes.id });
      return row;
    } catch (error) {
      if (unique(error)) {
        if (uniqueVehicleAssign(error)) throw new ConflictException("This vehicle is already assigned to another route.");
        throw new ConflictException("A route with this title already exists.");
      }
      throw error;
    }
  }

  async deleteRoute(tenantId: string, id: string) {
    const [existing] = await this.db.select({ id: routes.id }).from(routes).where(and(eq(routes.id, id), eq(routes.tenantId, tenantId))).limit(1);
    if (!existing) throw new NotFoundException("Route not found");
    const [assignment] = await this.db.select({ id: routeAssignments.id }).from(routeAssignments).where(and(eq(routeAssignments.tenantId, tenantId), eq(routeAssignments.routeId, id))).limit(1);
    if (assignment) throw new BadRequestException("Move students off this route before deleting it.");
    const [trip] = await this.db.select({ id: trips.id }).from(trips).where(and(eq(trips.tenantId, tenantId), eq(trips.routeId, id))).limit(1);
    if (trip) throw new BadRequestException("This route has trips. Remove them first.");
    await this.db.delete(routeStops).where(and(eq(routeStops.tenantId, tenantId), eq(routeStops.routeId, id)));
    await this.db.delete(routes).where(and(eq(routes.id, id), eq(routes.tenantId, tenantId)));
    return { ok: true };
  }

  private async requireVehicle(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: vehicles.id }).from(vehicles).where(and(eq(vehicles.id, id), eq(vehicles.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Vehicle not found");
  }

  private async requireDriver(tenantId: string, id: string) {
    const [row] = await this.db.select({ id: employees.id }).from(employees).where(and(eq(employees.id, id), eq(employees.tenantId, tenantId))).limit(1);
    if (!row) throw new NotFoundException("Driver not found");
  }
}

function moneyValue(value: unknown, label: string, fallback?: string) {
  if (value === undefined || value === null || value === "") {
    if (fallback !== undefined) return fallback;
    throw new BadRequestException(`${label} is required`);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0) throw new BadRequestException(`${label} must be 0 or more`);
  return parsed.toFixed(2);
}

function optionalYear(value: unknown) {
  if (value === undefined || value === null || value === "") return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || !Number.isInteger(parsed) || parsed < 1950 || parsed > 2100) {
    throw new BadRequestException("Year made is not valid");
  }
  return parsed;
}
