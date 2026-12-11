ALTER TABLE "exams" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "exams_tenant_name_unique" ON "exams" USING btree ("tenant_id","name");
