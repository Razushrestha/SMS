ALTER TABLE "behaviour_incidents" ADD COLUMN IF NOT EXISTS "points" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "behaviour_incidents" ADD COLUMN IF NOT EXISTS "negative" boolean DEFAULT false NOT NULL;
