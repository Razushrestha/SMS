CREATE TABLE IF NOT EXISTS "exam_question_groups" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "name" text NOT NULL,
  "description" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "exam_question_groups" ADD CONSTRAINT "exam_question_groups_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
CREATE UNIQUE INDEX IF NOT EXISTS "exam_question_group_name" ON "exam_question_groups" USING btree ("tenant_id","name");

CREATE TABLE IF NOT EXISTS "exam_question_bank" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "group_id" uuid NOT NULL,
  "question" text NOT NULL,
  "marks" integer DEFAULT 1 NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "exam_question_bank" ADD CONSTRAINT "exam_question_bank_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_question_bank" ADD CONSTRAINT "exam_question_bank_group_id_exam_question_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."exam_question_groups"("id") ON DELETE cascade ON UPDATE no action;

CREATE TABLE IF NOT EXISTS "online_exams" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL,
  "group_id" uuid NOT NULL,
  "name" text NOT NULL,
  "duration_minutes" integer DEFAULT 30 NOT NULL,
  "instruction" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "online_exams" ADD CONSTRAINT "online_exams_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "online_exams" ADD CONSTRAINT "online_exams_group_id_exam_question_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."exam_question_groups"("id") ON DELETE restrict ON UPDATE no action;
CREATE UNIQUE INDEX IF NOT EXISTS "online_exam_name" ON "online_exams" USING btree ("tenant_id","name");
