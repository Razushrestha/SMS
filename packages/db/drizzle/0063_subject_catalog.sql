CREATE TABLE IF NOT EXISTS "subject_catalog" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"kind" text DEFAULT 'theory' NOT NULL,
	"code" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "subject_catalog_tenant_name" ON "subject_catalog" USING btree ("tenant_id","name");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "subject_catalog_tenant_code" ON "subject_catalog" USING btree ("tenant_id","code");
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "subject_catalog" ADD CONSTRAINT "subject_catalog_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
INSERT INTO "subject_catalog" ("tenant_id", "name", "kind", "code")
SELECT x.tenant_id, x.name, 'theory', lpad(x.rn::text, 2, '0')
FROM (
  SELECT d.tenant_id, d.name, row_number() OVER (PARTITION BY d.tenant_id ORDER BY d.name) AS rn
  FROM (SELECT DISTINCT tenant_id, name FROM "subjects") d
) x
ON CONFLICT DO NOTHING;
