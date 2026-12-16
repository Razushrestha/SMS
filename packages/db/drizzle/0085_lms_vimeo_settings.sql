CREATE TABLE IF NOT EXISTS "lms_vimeo_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"same_api_for_all" boolean DEFAULT true NOT NULL,
	"client_id" text,
	"client_secret" text,
	"access_token" text,
	"upload_type" text DEFAULT 'direct' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_vimeo_settings" ADD CONSTRAINT "lms_vimeo_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
