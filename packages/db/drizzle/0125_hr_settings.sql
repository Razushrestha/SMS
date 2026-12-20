CREATE TABLE IF NOT EXISTS "hr_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"due_fees_login" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "hr_settings" ADD CONSTRAINT "hr_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
