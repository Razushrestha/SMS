ALTER TABLE "dormitory_rooms" ADD COLUMN IF NOT EXISTS "cost_per_bed" numeric(12, 2) NOT NULL DEFAULT '0.00';
ALTER TABLE "dormitory_rooms" ADD COLUMN IF NOT EXISTS "description" text;
