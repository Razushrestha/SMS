UPDATE "class_section_assignments" AS "kept"
SET "teacher_id" = NULL
WHERE "teacher_id" IS NOT NULL
  AND EXISTS (
    SELECT 1
    FROM "class_section_assignments" AS "first"
    WHERE "first"."tenant_id" = "kept"."tenant_id"
      AND "first"."teacher_id" = "kept"."teacher_id"
      AND "first"."id" < "kept"."id"
  );
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "class_teacher_once" ON "class_section_assignments" USING btree ("tenant_id","teacher_id") WHERE "teacher_id" IS NOT NULL;
