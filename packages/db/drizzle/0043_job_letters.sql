CREATE TABLE IF NOT EXISTS "job_letters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"employee_id" uuid NOT NULL,
	"serial_no" integer NOT NULL,
	"last_printed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_printed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "job_letters" ADD CONSTRAINT "job_letters_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "job_letters" ADD CONSTRAINT "job_letters_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "job_letters" ADD CONSTRAINT "job_letters_last_printed_by_users_id_fk" FOREIGN KEY ("last_printed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "job_letters_employee_unique" ON "job_letters" USING btree ("tenant_id","employee_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "job_letters_serial_unique" ON "job_letters" USING btree ("tenant_id","serial_no");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "job_letters_tenant_idx" ON "job_letters" USING btree ("tenant_id");
