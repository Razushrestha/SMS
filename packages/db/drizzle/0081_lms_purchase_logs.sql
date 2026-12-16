CREATE TABLE IF NOT EXISTS "lms_purchase_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"enroll_id" uuid,
	"student_id" uuid NOT NULL,
	"class_id" uuid,
	"section_id" uuid,
	"payment_date" timestamp with time zone DEFAULT now() NOT NULL,
	"amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"note" text,
	"file_name" text,
	"file_data" text,
	"status" text DEFAULT 'paid' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_purchase_logs" ADD CONSTRAINT "lms_purchase_logs_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_purchase_logs" ADD CONSTRAINT "lms_purchase_logs_enroll_id_lms_course_enrolls_id_fk" FOREIGN KEY ("enroll_id") REFERENCES "public"."lms_course_enrolls"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_purchase_logs" ADD CONSTRAINT "lms_purchase_logs_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_purchase_logs" ADD CONSTRAINT "lms_purchase_logs_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_purchase_logs" ADD CONSTRAINT "lms_purchase_logs_section_id_academic_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."academic_sections"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lms_purchase_logs_tenant_idx" ON "lms_purchase_logs" USING btree ("tenant_id","payment_date");
