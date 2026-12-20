CREATE TABLE IF NOT EXISTS "teacher_evaluation_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"evaluation_enabled" boolean DEFAULT true NOT NULL,
	"approval_mode" text DEFAULT 'auto' NOT NULL,
	"submitted_by" text DEFAULT 'student' NOT NULL,
	"submission_time" text DEFAULT 'any' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "teacher_evaluation_settings" ADD CONSTRAINT "teacher_evaluation_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
