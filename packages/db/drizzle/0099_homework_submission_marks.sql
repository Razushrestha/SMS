ALTER TABLE "homework" ADD COLUMN IF NOT EXISTS "submission_date" date;
--> statement-breakpoint
UPDATE "homework" SET "submission_date" = "homework_date" WHERE "submission_date" IS NULL;
--> statement-breakpoint
ALTER TABLE "homework" ALTER COLUMN "submission_date" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "homework" ADD COLUMN IF NOT EXISTS "marks" integer NOT NULL DEFAULT 0;
