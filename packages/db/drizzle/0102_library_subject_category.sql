ALTER TABLE "subject_catalog" ADD COLUMN IF NOT EXISTS "library_category_id" uuid;
DO $$
BEGIN
  ALTER TABLE "subject_catalog"
    ADD CONSTRAINT "subject_catalog_library_category_id_library_book_categories_id_fk"
    FOREIGN KEY ("library_category_id") REFERENCES "public"."library_book_categories"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;
