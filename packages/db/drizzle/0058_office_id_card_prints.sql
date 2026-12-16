CREATE TABLE IF NOT EXISTS "office_id_card_prints" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE cascade,
  "card_id" uuid NOT NULL REFERENCES "office_id_cards"("id") ON DELETE cascade,
  "role" text NOT NULL,
  "grid_gap_px" integer NOT NULL DEFAULT 0,
  "person_count" integer NOT NULL DEFAULT 0,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX IF NOT EXISTS "office_id_card_prints_tenant_idx" ON "office_id_card_prints" ("tenant_id", "created_at");
