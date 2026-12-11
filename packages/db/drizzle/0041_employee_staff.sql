ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "staff_code" text;--> statement-breakpoint
UPDATE "employees" SET "staff_code" = 'EMP-' || lpad(numbered.n::text, 4, '0')
FROM (
  SELECT id, row_number() OVER (PARTITION BY tenant_id ORDER BY created_at, id) AS n
  FROM "employees"
) numbered
WHERE "employees".id = numbered.id AND ("employees"."staff_code" IS NULL OR "employees"."staff_code" = '');--> statement-breakpoint
ALTER TABLE "employees" ALTER COLUMN "staff_code" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "employees_tenant_code" ON "employees" USING btree ("tenant_id","staff_code");--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "employee_form_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"hidden_fields" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "employee_form_settings" ADD CONSTRAINT "employee_form_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
