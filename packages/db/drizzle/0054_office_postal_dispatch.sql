CREATE TABLE IF NOT EXISTS "office_postal_dispatch" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "to_title" text NOT NULL,
  "reference_no" text NOT NULL,
  "address" text NOT NULL,
  "note" text NOT NULL,
  "from_title" text NOT NULL,
  "dispatch_date" date,
  "file_name" text,
  "file_data" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "office_postal_dispatch_tenant_idx" ON "office_postal_dispatch" ("tenant_id", "dispatch_date");
