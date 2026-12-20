CREATE TABLE IF NOT EXISTS "exam_schedules" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "type_id" uuid NOT NULL,
  "class_id" uuid NOT NULL,
  "section_id" uuid NOT NULL,
  "subject_id" uuid NOT NULL,
  "exam_date" date,
  "starts_at" text,
  "ends_at" text,
  "room" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_type_id_exam_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."exam_types"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_section_id_academic_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."academic_sections"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_schedules" ADD CONSTRAINT "exam_schedules_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX IF NOT EXISTS "exam_schedule_once" ON "exam_schedules" USING btree ("tenant_id","type_id","class_id","section_id","subject_id");
