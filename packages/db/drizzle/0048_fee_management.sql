ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "receipt_no" text;
ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "method" text DEFAULT 'cash' NOT NULL;
ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "reference" text DEFAULT '' NOT NULL;
ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "remarks" text DEFAULT '' NOT NULL;
ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'posted' NOT NULL;
ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "collected_by" uuid;
ALTER TABLE "fee_payments" ADD COLUMN IF NOT EXISTS "invoice_id" uuid;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'unpaid' NOT NULL;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "cancelled_at" timestamptz;
ALTER TABLE "fee_invoices" ADD COLUMN IF NOT EXISTS "cancelled_by" uuid;
CREATE INDEX IF NOT EXISTS "fee_payments_month" ON "fee_payments" USING btree ("tenant_id","fee_month");
CREATE INDEX IF NOT EXISTS "fee_payments_student" ON "fee_payments" USING btree ("tenant_id","student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "fee_payment_receipt" ON "fee_payments" USING btree ("tenant_id","receipt_no") WHERE "receipt_no" IS NOT NULL;
CREATE INDEX IF NOT EXISTS "fee_invoices_month" ON "fee_invoices" USING btree ("tenant_id","fee_month");
DROP INDEX IF EXISTS "fee_invoice_once";
CREATE UNIQUE INDEX IF NOT EXISTS "fee_invoice_once_open" ON "fee_invoices" USING btree ("tenant_id","student_id","fee_month") WHERE "status" <> 'cancelled';
CREATE TABLE IF NOT EXISTS "fee_categories" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "description" text DEFAULT '' NOT NULL,
  "kind" text DEFAULT 'recurring' NOT NULL,
  "default_amount" numeric(12, 2) DEFAULT '0' NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "fee_category_name" ON "fee_categories" USING btree ("tenant_id","name");
CREATE TABLE IF NOT EXISTS "fee_category_classes" (
  "category_id" uuid NOT NULL REFERENCES "fee_categories"("id") ON DELETE cascade,
  "class_id" uuid NOT NULL REFERENCES "classes"("id") ON DELETE cascade,
  PRIMARY KEY ("category_id","class_id")
);
CREATE TABLE IF NOT EXISTS "fee_structures" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "category_id" uuid NOT NULL REFERENCES "fee_categories"("id") ON DELETE restrict,
  "class_id" uuid REFERENCES "classes"("id") ON DELETE cascade,
  "amount" numeric(12, 2) NOT NULL,
  "frequency" text DEFAULT 'monthly' NOT NULL,
  "due_day" integer DEFAULT 10 NOT NULL,
  "late_fine_type" text DEFAULT 'none' NOT NULL,
  "late_fine_value" numeric(12, 2) DEFAULT '0' NOT NULL,
  "grace_days" integer DEFAULT 0 NOT NULL,
  "installments" boolean DEFAULT false NOT NULL,
  "bill_month" text,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "fee_structures_tenant_class" ON "fee_structures" USING btree ("tenant_id","class_id");
CREATE TABLE IF NOT EXISTS "fee_settings" (
  "tenant_id" uuid PRIMARY KEY REFERENCES "tenants"("id") ON DELETE cascade,
  "invoice_prefix" text DEFAULT 'INV' NOT NULL,
  "receipt_prefix" text DEFAULT 'RCP' NOT NULL,
  "refund_prefix" text DEFAULT 'REF' NOT NULL,
  "grace_days" integer DEFAULT 0 NOT NULL,
  "allow_partial" boolean DEFAULT true NOT NULL,
  "require_discount_approval" boolean DEFAULT true NOT NULL,
  "late_fee_enabled" boolean DEFAULT true NOT NULL,
  "notify_parents" boolean DEFAULT true NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "fee_methods" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "code" text NOT NULL,
  "name" text NOT NULL,
  "instructions" text DEFAULT '' NOT NULL,
  "active" boolean DEFAULT true NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "fee_method_code" ON "fee_methods" USING btree ("tenant_id","code");
CREATE TABLE IF NOT EXISTS "fee_discounts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "student_id" uuid NOT NULL REFERENCES "students"("id") ON DELETE cascade,
  "kind" text NOT NULL,
  "mode" text NOT NULL,
  "value" numeric(12, 2) NOT NULL,
  "category_id" uuid REFERENCES "fee_categories"("id") ON DELETE set null,
  "from_month" text NOT NULL,
  "to_month" text NOT NULL,
  "reason" text DEFAULT '' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "approved_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "fee_discounts_student" ON "fee_discounts" USING btree ("tenant_id","student_id","status");
CREATE TABLE IF NOT EXISTS "fee_refunds" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "payment_id" uuid NOT NULL REFERENCES "fee_payments"("id") ON DELETE restrict,
  "amount" numeric(12, 2) NOT NULL,
  "reason" text NOT NULL,
  "method" text DEFAULT 'cash' NOT NULL,
  "reference" text DEFAULT '' NOT NULL,
  "status" text DEFAULT 'pending' NOT NULL,
  "receipt_no" text NOT NULL,
  "approved_by" uuid REFERENCES "users"("id") ON DELETE set null,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "fee_refund_receipt" ON "fee_refunds" USING btree ("tenant_id","receipt_no");
CREATE TABLE IF NOT EXISTS "fee_installment_plans" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "name" text NOT NULL,
  "class_id" uuid REFERENCES "classes"("id") ON DELETE cascade,
  "splits" integer DEFAULT 12 NOT NULL,
  "due_day" integer DEFAULT 10 NOT NULL,
  "active" boolean DEFAULT true NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "fee_invoice_items" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "invoice_id" uuid NOT NULL REFERENCES "fee_invoices"("id") ON DELETE cascade,
  "category_id" uuid REFERENCES "fee_categories"("id") ON DELETE set null,
  "name" text NOT NULL,
  "amount" numeric(12, 2) NOT NULL
);
