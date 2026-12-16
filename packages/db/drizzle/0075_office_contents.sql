CREATE TABLE IF NOT EXISTS "office_contents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"content_type_id" uuid NOT NULL,
	"youtube_url" text,
	"file_name" text,
	"file_data" text,
	"file_size" integer,
	"share_token" uuid DEFAULT gen_random_uuid() NOT NULL,
	"uploaded_by_id" uuid,
	"uploaded_by_name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "office_contents" ADD CONSTRAINT "office_contents_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "office_contents" ADD CONSTRAINT "office_contents_content_type_id_office_content_types_id_fk" FOREIGN KEY ("content_type_id") REFERENCES "public"."office_content_types"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "office_contents" ADD CONSTRAINT "office_contents_uploaded_by_id_users_id_fk" FOREIGN KEY ("uploaded_by_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "office_contents_share_token" ON "office_contents" ("share_token");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "office_contents_kind_idx" ON "office_contents" ("tenant_id","kind","created_at");
