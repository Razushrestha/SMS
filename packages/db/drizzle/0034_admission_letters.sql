ALTER TABLE "institutes" ADD COLUMN IF NOT EXISTS "email" text;--> statement-breakpoint
ALTER TABLE "school_preferences" ADD COLUMN IF NOT EXISTS "portal_login_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "school_preferences" ADD COLUMN IF NOT EXISTS "android_app_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "school_preferences" ADD COLUMN IF NOT EXISTS "ios_app_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "admission_letters" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"serial_no" integer NOT NULL,
	"last_printed_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_printed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "admission_letters" ADD CONSTRAINT "admission_letters_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admission_letters" ADD CONSTRAINT "admission_letters_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admission_letters" ADD CONSTRAINT "admission_letters_last_printed_by_users_id_fk" FOREIGN KEY ("last_printed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "admission_letters_student_unique" ON "admission_letters" USING btree ("tenant_id","student_id");--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "admission_letters_serial_unique" ON "admission_letters" USING btree ("tenant_id","serial_no");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "admission_letters_tenant_idx" ON "admission_letters" USING btree ("tenant_id");
