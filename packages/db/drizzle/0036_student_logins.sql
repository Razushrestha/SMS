ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "portal_password_set_at" timestamp with time zone;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "student_login_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"hidden_columns" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"page_size" integer DEFAULT 10 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "student_login_settings" ADD CONSTRAINT "student_login_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
