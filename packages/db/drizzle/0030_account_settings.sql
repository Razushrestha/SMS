ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "updated_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "tenant_plans" ADD COLUMN IF NOT EXISTS "billing_interval" text DEFAULT 'yearly' NOT NULL;
