ALTER TABLE "dormitories" ADD COLUMN IF NOT EXISTS "intake" integer NOT NULL DEFAULT 0;
ALTER TABLE "dormitories" ADD COLUMN IF NOT EXISTS "description" text;
