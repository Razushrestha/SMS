ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "code" text;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "guardian_name" text;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "address" text;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "father_name" text;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "father_phone" text;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "mother_name" text;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "mother_phone" text;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "deactivated_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "deactivate_reason" text;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "deactivated_by" uuid;--> statement-breakpoint
ALTER TABLE "families" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
UPDATE "families" SET "code" = 'FAM-' || lpad(numbered.n::text, 4, '0')
FROM (
  SELECT id, row_number() OVER (PARTITION BY tenant_id ORDER BY created_at, id) AS n
  FROM "families"
) numbered
WHERE "families".id = numbered.id AND ("families"."code" IS NULL OR "families"."code" = '');--> statement-breakpoint
ALTER TABLE "families" ALTER COLUMN "code" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "families_tenant_code" ON "families" USING btree ("tenant_id","code");--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "families" ADD CONSTRAINT "families_deactivated_by_users_id_fk" FOREIGN KEY ("deactivated_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "family_guardians" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"name" text NOT NULL,
	"phone" text,
	"relation" text DEFAULT 'guardian' NOT NULL,
	"is_primary" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "family_guardians" ADD CONSTRAINT "family_guardians_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "family_guardians" ADD CONSTRAINT "family_guardians_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "family_guardians_family_idx" ON "family_guardians" USING btree ("family_id");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "family_status_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"action" text NOT NULL,
	"reason" text,
	"actor_id" uuid,
	"actor_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "family_status_events" ADD CONSTRAINT "family_status_events_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "family_status_events" ADD CONSTRAINT "family_status_events_family_id_families_id_fk" FOREIGN KEY ("family_id") REFERENCES "public"."families"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "family_status_events" ADD CONSTRAINT "family_status_events_actor_id_users_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "family_status_events_family_idx" ON "family_status_events" USING btree ("family_id","created_at");
