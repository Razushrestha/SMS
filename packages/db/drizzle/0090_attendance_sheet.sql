ALTER TYPE "attendance_status" ADD VALUE IF NOT EXISTS 'late';
ALTER TYPE "attendance_status" ADD VALUE IF NOT EXISTS 'half_day';
ALTER TYPE "attendance_status" ADD VALUE IF NOT EXISTS 'holiday';
ALTER TABLE "attendance_records" ADD COLUMN IF NOT EXISTS "note" text DEFAULT '' NOT NULL;
