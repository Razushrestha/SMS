CREATE TABLE IF NOT EXISTS "id_card_settings" (
	"tenant_id" uuid NOT NULL,
	"kind" text DEFAULT 'student' NOT NULL,
	"style" text DEFAULT 'default' NOT NULL,
	"show_barcode" boolean DEFAULT true NOT NULL,
	"show_qr" boolean DEFAULT true NOT NULL,
	"show_photo" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "id_card_settings_tenant_id_kind_pk" PRIMARY KEY("tenant_id","kind")
);--> statement-breakpoint
ALTER TABLE "id_card_settings" ADD CONSTRAINT "id_card_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "id_card_prints" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"kind" text DEFAULT 'student' NOT NULL,
	"style" text NOT NULL,
	"card_count" integer DEFAULT 0 NOT NULL,
	"printed_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "id_card_prints" ADD CONSTRAINT "id_card_prints_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "id_card_prints" ADD CONSTRAINT "id_card_prints_printed_by_users_id_fk" FOREIGN KEY ("printed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "id_card_prints_tenant_idx" ON "id_card_prints" USING btree ("tenant_id","created_at");
