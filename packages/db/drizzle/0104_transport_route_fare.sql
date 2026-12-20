ALTER TABLE "routes" ALTER COLUMN "vehicle_id" DROP NOT NULL;
ALTER TABLE "routes" DROP CONSTRAINT IF EXISTS "routes_vehicle_id_vehicles_id_fk";
ALTER TABLE "routes" ADD CONSTRAINT "routes_vehicle_id_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "vehicles"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
ALTER TABLE "routes" ADD COLUMN IF NOT EXISTS "fare" numeric(12, 2) NOT NULL DEFAULT '0.00';
ALTER TABLE "routes" ADD COLUMN IF NOT EXISTS "created_at" timestamp with time zone NOT NULL DEFAULT now();
CREATE UNIQUE INDEX IF NOT EXISTS "routes_tenant_name" ON "routes" ("tenant_id", "name");
