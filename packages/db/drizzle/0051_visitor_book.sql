CREATE TABLE IF NOT EXISTS "visitor_book" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "purpose" text NOT NULL,
  "name" text NOT NULL,
  "phone" text,
  "id_number" text NOT NULL,
  "person_count" integer NOT NULL DEFAULT 1,
  "visit_date" date NOT NULL,
  "in_time" text NOT NULL,
  "out_time" text NOT NULL,
  "file_name" text,
  "file_data" text,
  "created_by_id" uuid REFERENCES "users"("id") ON DELETE set null,
  "created_by_name" text,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "visitor_book_tenant_idx" ON "visitor_book" ("tenant_id", "visit_date");
