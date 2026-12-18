CREATE TABLE IF NOT EXISTS "behaviour_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"student_comment" boolean DEFAULT true NOT NULL,
	"parent_comment" boolean DEFAULT true NOT NULL,
	"student_view" boolean DEFAULT true NOT NULL,
	"parent_view" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "behaviour_settings" ADD CONSTRAINT "behaviour_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
