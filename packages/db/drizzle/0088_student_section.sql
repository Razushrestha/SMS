ALTER TABLE "students" ADD COLUMN IF NOT EXISTS "category_id" uuid;
CREATE TABLE IF NOT EXISTS "student_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "student_groups" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "student_group_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"student_id" uuid NOT NULL
);
CREATE TABLE IF NOT EXISTS "student_extra_classes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"class_id" uuid NOT NULL
);
CREATE TABLE IF NOT EXISTS "student_info_settings" (
	"tenant_id" uuid PRIMARY KEY NOT NULL,
	"sms_hour" integer DEFAULT 16 NOT NULL,
	"sms_minute" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "behaviour_incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"description" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "student_incidents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"incident_id" uuid NOT NULL,
	"student_id" uuid NOT NULL,
	"class_id" uuid,
	"section_id" uuid,
	"note" text,
	"assigned_on" date NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "library_book_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "library_books" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"category_id" uuid,
	"subject_id" uuid,
	"title" text NOT NULL,
	"author" text,
	"copies" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "library_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"student_id" uuid,
	"employee_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "library_issues" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"book_id" uuid NOT NULL,
	"member_id" uuid NOT NULL,
	"issued_on" date NOT NULL,
	"due_on" date,
	"returned_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "dormitory_types" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "dormitories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"type_id" uuid,
	"name" text NOT NULL,
	"address" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE TABLE IF NOT EXISTS "dormitory_rooms" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"dormitory_id" uuid NOT NULL,
	"type_id" uuid,
	"name" text NOT NULL,
	"capacity" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
ALTER TABLE "student_categories" ADD CONSTRAINT "student_categories_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_groups" ADD CONSTRAINT "student_groups_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_group_members" ADD CONSTRAINT "student_group_members_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_group_members" ADD CONSTRAINT "student_group_members_group_id_student_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."student_groups"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_group_members" ADD CONSTRAINT "student_group_members_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_extra_classes" ADD CONSTRAINT "student_extra_classes_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_extra_classes" ADD CONSTRAINT "student_extra_classes_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_extra_classes" ADD CONSTRAINT "student_extra_classes_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_info_settings" ADD CONSTRAINT "student_info_settings_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "behaviour_incidents" ADD CONSTRAINT "behaviour_incidents_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_incidents" ADD CONSTRAINT "student_incidents_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_incidents" ADD CONSTRAINT "student_incidents_incident_id_behaviour_incidents_id_fk" FOREIGN KEY ("incident_id") REFERENCES "public"."behaviour_incidents"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_incidents" ADD CONSTRAINT "student_incidents_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "student_incidents" ADD CONSTRAINT "student_incidents_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "student_incidents" ADD CONSTRAINT "student_incidents_section_id_academic_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."academic_sections"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "library_book_categories" ADD CONSTRAINT "library_book_categories_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "library_books" ADD CONSTRAINT "library_books_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "library_books" ADD CONSTRAINT "library_books_category_id_library_book_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."library_book_categories"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "library_books" ADD CONSTRAINT "library_books_subject_id_subject_catalog_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."subject_catalog"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "library_members" ADD CONSTRAINT "library_members_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "library_members" ADD CONSTRAINT "library_members_student_id_students_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."students"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "library_members" ADD CONSTRAINT "library_members_employee_id_employees_id_fk" FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "library_issues" ADD CONSTRAINT "library_issues_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "library_issues" ADD CONSTRAINT "library_issues_book_id_library_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."library_books"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "library_issues" ADD CONSTRAINT "library_issues_member_id_library_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "public"."library_members"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "dormitory_types" ADD CONSTRAINT "dormitory_types_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "dormitories" ADD CONSTRAINT "dormitories_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "dormitories" ADD CONSTRAINT "dormitories_type_id_dormitory_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."dormitory_types"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "dormitory_rooms" ADD CONSTRAINT "dormitory_rooms_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "dormitory_rooms" ADD CONSTRAINT "dormitory_rooms_dormitory_id_dormitories_id_fk" FOREIGN KEY ("dormitory_id") REFERENCES "public"."dormitories"("id") ON DELETE cascade ON UPDATE no action;
ALTER TABLE "dormitory_rooms" ADD CONSTRAINT "dormitory_rooms_type_id_dormitory_types_id_fk" FOREIGN KEY ("type_id") REFERENCES "public"."dormitory_types"("id") ON DELETE set null ON UPDATE no action;
ALTER TABLE "students" ADD CONSTRAINT "students_category_id_student_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."student_categories"("id") ON DELETE set null ON UPDATE no action;
CREATE UNIQUE INDEX IF NOT EXISTS "student_category_name" ON "student_categories" USING btree ("tenant_id","name");
CREATE UNIQUE INDEX IF NOT EXISTS "student_group_name" ON "student_groups" USING btree ("tenant_id","name");
CREATE UNIQUE INDEX IF NOT EXISTS "student_group_member_once" ON "student_group_members" USING btree ("group_id","student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "student_extra_class_once" ON "student_extra_classes" USING btree ("student_id","class_id");
CREATE UNIQUE INDEX IF NOT EXISTS "behaviour_incident_name" ON "behaviour_incidents" USING btree ("tenant_id","name");
CREATE UNIQUE INDEX IF NOT EXISTS "library_book_category_name" ON "library_book_categories" USING btree ("tenant_id","name");
CREATE UNIQUE INDEX IF NOT EXISTS "library_member_student_once" ON "library_members" USING btree ("tenant_id","student_id");
CREATE UNIQUE INDEX IF NOT EXISTS "library_member_employee_once" ON "library_members" USING btree ("tenant_id","employee_id");
CREATE UNIQUE INDEX IF NOT EXISTS "dormitory_type_name" ON "dormitory_types" USING btree ("tenant_id","name");
CREATE UNIQUE INDEX IF NOT EXISTS "dormitory_name" ON "dormitories" USING btree ("tenant_id","name");
CREATE UNIQUE INDEX IF NOT EXISTS "dormitory_room_name" ON "dormitory_rooms" USING btree ("dormitory_id","name");
