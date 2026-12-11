CREATE INDEX IF NOT EXISTS "statement_entries_tenant_date" ON "statement_entries" USING btree ("tenant_id","entry_date");
