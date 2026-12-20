ALTER TABLE "exam_question_bank" ADD COLUMN IF NOT EXISTS "class_id" uuid;
ALTER TABLE "exam_question_bank" ADD COLUMN IF NOT EXISTS "section_id" uuid;
ALTER TABLE "exam_question_bank" ADD COLUMN IF NOT EXISTS "question_type" text DEFAULT 'Multiple Choice' NOT NULL;
ALTER TABLE "exam_question_bank" ADD CONSTRAINT "exam_question_bank_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "exam_question_bank" ADD CONSTRAINT "exam_question_bank_section_id_academic_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."academic_sections"("id") ON DELETE set null ON UPDATE no action;
