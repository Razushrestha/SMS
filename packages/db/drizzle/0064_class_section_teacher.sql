ALTER TABLE "class_section_assignments" ADD COLUMN IF NOT EXISTS "teacher_id" uuid;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "class_section_assignments" ADD CONSTRAINT "class_section_assignments_teacher_id_employees_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
