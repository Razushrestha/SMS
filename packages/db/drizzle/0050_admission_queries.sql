CREATE TABLE IF NOT EXISTS "admission_queries" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "phone" text,
  "email" text,
  "address" text,
  "description" text,
  "query_date" date NOT NULL,
  "next_follow_up_date" date NOT NULL,
  "last_follow_up_date" date,
  "assigned_employee_id" uuid REFERENCES "employees"("id") ON DELETE set null,
  "reference" text NOT NULL,
  "source" text NOT NULL,
  "class_id" uuid REFERENCES "classes"("id") ON DELETE set null,
  "class_name" text,
  "child_count" integer NOT NULL DEFAULT 1,
  "status" text NOT NULL DEFAULT 'open',
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "admission_queries_tenant_idx" ON "admission_queries" ("tenant_id", "query_date");
