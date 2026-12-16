CREATE TABLE IF NOT EXISTS "lms_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"admin_commission" numeric(6, 2) DEFAULT '30' NOT NULL,
	"teacher_commission" numeric(6, 2) DEFAULT '70' NOT NULL,
	"show_review" boolean DEFAULT false NOT NULL,
	"show_instructor_review" boolean DEFAULT true NOT NULL,
	"show_qa" boolean DEFAULT true NOT NULL,
	"lms_checkout" boolean DEFAULT true NOT NULL,
	"pay_later" boolean DEFAULT false NOT NULL,
	"pay_later_due_day" integer DEFAULT 10 NOT NULL,
	"pay_later_message" text DEFAULT 'Hello Your Payment Will Be Adds Into Fees' NOT NULL,
	"hosts" jsonb DEFAULT '["self","youtube","url","vimeo","iframe","image","pdf","word","excel","powerpoint","text","zip"]'::jsonb NOT NULL,
	"show_instructor_enrolled" boolean DEFAULT true NOT NULL,
	"auto_approve_course" boolean DEFAULT false NOT NULL,
	"show_instructor_courses" boolean DEFAULT true NOT NULL,
	"lesson_complete_manually" boolean DEFAULT false NOT NULL,
	"video_seek_bar" boolean DEFAULT false NOT NULL,
	"youtube_default_player" boolean DEFAULT false NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "lms_settings" ADD CONSTRAINT "lms_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION WHEN duplicate_object THEN null; END $$;
