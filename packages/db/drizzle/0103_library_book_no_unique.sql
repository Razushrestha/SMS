CREATE UNIQUE INDEX IF NOT EXISTS "library_books_tenant_book_no" ON "library_books" ("tenant_id", "book_no") WHERE "book_no" IS NOT NULL;
