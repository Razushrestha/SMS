CREATE TABLE IF NOT EXISTS "fee_bank_payments" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE cascade,
  "paid_on" date NOT NULL,
  "amount" numeric(12, 2) NOT NULL,
  "note" text DEFAULT '' NOT NULL,
  "transaction_ref" text DEFAULT '' NOT NULL,
  "file_name" text DEFAULT '' NOT NULL,
  "file_data" text DEFAULT '' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "decided_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "decided_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "fee_bank_payments_tenant_date" ON "fee_bank_payments" ("tenant_id", "paid_on");
