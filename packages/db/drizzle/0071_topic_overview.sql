ALTER TABLE "class_topics" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'incomplete' NOT NULL;
--> statement-breakpoint
ALTER TABLE "class_topics" ADD COLUMN IF NOT EXISTS "completed_date" date;
--> statement-breakpoint
ALTER TABLE "class_topics" ADD COLUMN IF NOT EXISTS "teacher_id" uuid;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "class_topics" ADD CONSTRAINT "class_topics_teacher_id_employees_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."employees"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
