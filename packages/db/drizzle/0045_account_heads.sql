ALTER TABLE "account_heads" ADD COLUMN IF NOT EXISTS "serial" integer;--> statement-breakpoint
UPDATE "account_heads" AS heads
SET "serial" = ranked.n
FROM (
  SELECT "id", ROW_NUMBER() OVER (PARTITION BY "tenant_id" ORDER BY "created_at", "name") AS n
  FROM "account_heads"
) AS ranked
WHERE heads."id" = ranked."id" AND heads."serial" IS NULL;--> statement-breakpoint
UPDATE "account_heads" SET "serial" = 1 WHERE "serial" IS NULL;--> statement-breakpoint
ALTER TABLE "account_heads" ALTER COLUMN "serial" SET DEFAULT 1;--> statement-breakpoint
ALTER TABLE "account_heads" ALTER COLUMN "serial" SET NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "account_head_serial_once" ON "account_heads" USING btree ("tenant_id","serial");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "account_head_name_once" ON "account_heads" USING btree ("tenant_id","name");
