CREATE TABLE IF NOT EXISTS "exam_types" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "name" text NOT NULL,
  "average_passing" boolean DEFAULT true NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "exam_types" ADD CONSTRAINT "exam_types_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX IF NOT EXISTS "exam_type_name" ON "exam_types" USING btree ("tenant_id","name");

CREATE TABLE IF NOT EXISTS "exam_setups" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "type_id" uuid NOT NULL,
  "class_id" uuid NOT NULL,
  "section_id" uuid NOT NULL,
  "subject_id" uuid NOT NULL,
  "exam_mark" numeric(8, 2) DEFAULT '0' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "exam_setups" ADD CONSTRAINT "exam_setups_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_setups" ADD CONSTRAINT "exam_setups_type_id_exam_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."exam_types"("id") ON DELETE restrict ON UPDATE no action;
ALTER TABLE "exam_setups" ADD CONSTRAINT "exam_setups_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_setups" ADD CONSTRAINT "exam_setups_section_id_academic_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."academic_sections"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_setups" ADD CONSTRAINT "exam_setups_subject_id_subjects_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subjects"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX IF NOT EXISTS "exam_setup_once" ON "exam_setups" USING btree ("tenant_id","type_id","class_id","section_id","subject_id");

CREATE TABLE IF NOT EXISTS "exam_mark_distributions" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "setup_id" uuid NOT NULL,
  "title" text NOT NULL,
  "marks" numeric(8, 2) DEFAULT '0' NOT NULL,
  "sort_order" integer DEFAULT 0 NOT NULL
);
ALTER TABLE "exam_mark_distributions" ADD CONSTRAINT "exam_mark_distributions_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_mark_distributions" ADD CONSTRAINT "exam_mark_distributions_setup_id_exam_setups_id_fk" FOREIGN KEY ("setup_id") REFERENCES "public"."exam_setups"("id") ON DELETE cascade ON UPDATE no action;
