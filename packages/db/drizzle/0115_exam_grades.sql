CREATE TABLE IF NOT EXISTS "exam_grades" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "name" text NOT NULL,
  "gpa" numeric(8, 2) DEFAULT '0' NOT NULL,
  "percent_from" numeric(8, 2) DEFAULT '0' NOT NULL,
  "percent_to" numeric(8, 2) DEFAULT '0' NOT NULL,
  "gpa_from" numeric(8, 2) DEFAULT '0' NOT NULL,
  "gpa_to" numeric(8, 2) DEFAULT '0' NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "exam_grades" ADD CONSTRAINT "exam_grades_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX IF NOT EXISTS "exam_grade_name" ON "exam_grades" USING btree ("tenant_id","name");
