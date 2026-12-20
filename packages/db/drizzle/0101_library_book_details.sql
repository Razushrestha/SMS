ALTER TABLE "library_books" ADD COLUMN IF NOT EXISTS "book_no" text;
ALTER TABLE "library_books" ADD COLUMN IF NOT EXISTS "isbn" text;
ALTER TABLE "library_books" ADD COLUMN IF NOT EXISTS "publisher" text;
ALTER TABLE "library_books" ADD COLUMN IF NOT EXISTS "rack_number" text;
ALTER TABLE "library_books" ADD COLUMN IF NOT EXISTS "price" numeric(12, 2) NOT NULL DEFAULT '0';
ALTER TABLE "library_books" ADD COLUMN IF NOT EXISTS "description" text;
