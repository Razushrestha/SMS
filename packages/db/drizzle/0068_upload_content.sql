ALTER TABLE "study_materials" ADD COLUMN IF NOT EXISTS "available_for" text DEFAULT 'admin' NOT NULL;
--> statement-breakpoint
ALTER TABLE "study_materials" ADD COLUMN IF NOT EXISTS "posted_date" date;
--> statement-breakpoint
UPDATE "study_materials" SET "posted_date" = COALESCE("posted_date", ("created_at")::date, CURRENT_DATE);
--> statement-breakpoint
ALTER TABLE "study_materials" ALTER COLUMN "posted_date" SET NOT NULL;
