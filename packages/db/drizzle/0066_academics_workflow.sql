ALTER TABLE "subject_catalog" ADD COLUMN IF NOT EXISTS "optional" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "timetable_slots" ADD COLUMN IF NOT EXISTS "section_id" uuid;
--> statement-breakpoint
UPDATE "timetable_slots" AS slots
SET "section_id" = linked."section_id"
FROM (
  SELECT DISTINCT ON ("class_id") "class_id", "section_id"
  FROM "class_section_assignments"
  ORDER BY "class_id", "section_id"
) AS linked
WHERE slots."section_id" IS NULL AND slots."class_id" = linked."class_id";
--> statement-breakpoint
DELETE FROM "timetable_slots" WHERE "section_id" IS NULL;
--> statement-breakpoint
ALTER TABLE "timetable_slots" ALTER COLUMN "section_id" SET NOT NULL;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "timetable_slots" ADD CONSTRAINT "timetable_slots_section_id_academic_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."academic_sections"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DROP INDEX IF EXISTS "timetable_class_once";
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "timetable_class_section_once" ON "timetable_slots" USING btree ("tenant_id","weekday","period_id","class_id","section_id");
