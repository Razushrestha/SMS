ALTER TABLE "vehicles" ADD COLUMN IF NOT EXISTS "license_number" text;
CREATE UNIQUE INDEX IF NOT EXISTS "routes_tenant_vehicle" ON "routes" ("tenant_id", "vehicle_id") WHERE "vehicle_id" IS NOT NULL;
