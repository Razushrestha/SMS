CREATE TABLE IF NOT EXISTS "exam_attendances" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "type_id" uuid NOT NULL,
  "class_id" uuid NOT NULL,
  "section_id" uuid NOT NULL,
  "subject_id" uuid NOT NULL,
  "student_id" uuid NOT NULL,
  "status" text DEFAULT 'present' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "exam_attendances" ADD CONSTRAINT "exam_attendances_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_attendances" ADD CONSTRAINT "exam_attendances_type_id_exam_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."exam_types"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "exam_attendances" ADD CONSTRAINT "exam_attendances_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_attendances" ADD CONSTRAINT "exam_attendances_section_id_academic_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."academic_sections"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_attendances" ADD CONSTRAINT "exam_attendances_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_attendances" ADD CONSTRAINT "exam_attendances_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX IF NOT EXISTS "exam_attendance_once" ON "exam_attendances" USING btree ("tenant_id","type_id","class_id","section_id","subject_id","student_id");
