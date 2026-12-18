ALTER TABLE "student_incidents" ADD COLUMN IF NOT EXISTS "student_comment" text;
--> statement-breakpoint
ALTER TABLE "student_incidents" ADD COLUMN IF NOT EXISTS "parent_comment" text;
