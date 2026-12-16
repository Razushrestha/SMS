CREATE TABLE IF NOT EXISTS "student_optional_subjects" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"subject_id" uuid NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "student_optional_subject_once" ON "student_optional_subjects" USING btree ("student_id","subject_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "student_optional_subject_class" ON "student_optional_subjects" USING btree ("subject_id");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "student_optional_subjects" ADD CONSTRAINT "student_optional_subjects_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "student_optional_subjects" ADD CONSTRAINT "student_optional_subjects_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "student_optional_subjects" ADD CONSTRAINT "student_optional_subjects_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
