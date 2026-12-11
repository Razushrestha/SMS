ALTER TABLE "statement_entries" ADD COLUMN IF NOT EXISTS "origin" text DEFAULT 'manual' NOT NULL;
