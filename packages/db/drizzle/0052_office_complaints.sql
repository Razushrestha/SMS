CREATE TABLE IF NOT EXISTS "office_complaints" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "complaint_by" text NOT NULL,
  "complaint_type" text NOT NULL,
  "source" text NOT NULL,
  "phone" text,
  "complaint_date" date,
  "actions_taken" text,
  "assigned" text,
  "description" text,
  "file_name" text,
  "file_data" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "office_complaints_tenant_idx" ON "office_complaints" ("tenant_id", "complaint_date");
