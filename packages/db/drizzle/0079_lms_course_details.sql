ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "subject_id" uuid;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "drip_content" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "assistant_teacher_id" uuid;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "prerequisites" text;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "overview" text;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "description" text;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "mode_of_delivery" text DEFAULT 'online' NOT NULL;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "level" text;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "complete_sequence" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "view_scope" text DEFAULT 'public' NOT NULL;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "duration_minutes" integer;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "certificate_template_id" uuid;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "preview_image" text;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "is_free" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "discount_price" numeric(12, 2);
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "related_course_id" uuid;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "meta_keywords" text;
--> statement-breakpoint
ALTER TABLE "lms_courses" ADD COLUMN IF NOT EXISTS "meta_description" text;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_courses" ADD CONSTRAINT "lms_courses_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_courses" ADD CONSTRAINT "lms_courses_assistant_teacher_id_employees_id_fk" FOREIGN KEY ("assistant_teacher_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_courses" ADD CONSTRAINT "lms_courses_certificate_template_id_certificate_templates_id_fk" FOREIGN KEY ("certificate_template_id") REFERENCES "public"."certificate_templates"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
