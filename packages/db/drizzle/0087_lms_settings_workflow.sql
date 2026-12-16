ALTER TABLE "lms_course_enrolls" ADD COLUMN IF NOT EXISTS "due_date" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "lms_fee_invoices" ADD COLUMN IF NOT EXISTS "admin_share" numeric(12, 2) DEFAULT '0' NOT NULL;
--> statement-breakpoint
ALTER TABLE "lms_fee_invoices" ADD COLUMN IF NOT EXISTS "teacher_share" numeric(12, 2) DEFAULT '0' NOT NULL;
