CREATE TABLE IF NOT EXISTS "office_phone_calls" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "name" text,
  "phone" text NOT NULL,
  "call_date" date,
  "follow_up_date" date,
  "duration" text,
  "description" text,
  "call_type" text NOT NULL DEFAULT 'Incoming',
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "office_phone_calls_tenant_idx" ON "office_phone_calls" ("tenant_id", "call_date");
