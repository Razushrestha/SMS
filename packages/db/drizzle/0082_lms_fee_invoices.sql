CREATE TABLE IF NOT EXISTS "lms_fee_invoices" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"enroll_id" uuid,
	"student_id" uuid NOT NULL,
	"course_id" uuid,
	"amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"waiver" numeric(12, 2) DEFAULT '0' NOT NULL,
	"fine" numeric(12, 2) DEFAULT '0' NOT NULL,
	"paid" numeric(12, 2) DEFAULT '0' NOT NULL,
	"status" text DEFAULT 'unpaid' NOT NULL,
	"invoice_date" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_fee_invoices" ADD CONSTRAINT "lms_fee_invoices_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_fee_invoices" ADD CONSTRAINT "lms_fee_invoices_enroll_id_lms_course_enrolls_id_fk" FOREIGN KEY ("enroll_id") REFERENCES "public"."lms_course_enrolls"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_fee_invoices" ADD CONSTRAINT "lms_fee_invoices_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_fee_invoices" ADD CONSTRAINT "lms_fee_invoices_course_id_lms_courses_id_fk" FOREIGN KEY ("course_id") REFERENCES "public"."lms_courses"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "lms_fee_invoices_tenant_idx" ON "lms_fee_invoices" USING btree ("tenant_id","invoice_date");
