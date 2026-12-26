CREATE TYPE "public"."peptide_schedule" AS ENUM('none', 'interval', 'weekdays');--> statement-breakpoint
CREATE TABLE "peptide_doses" (
	"id" serial PRIMARY KEY NOT NULL,
	"vial_id" integer NOT NULL,
	"date" date NOT NULL,
	"units" numeric(10, 4) NOT NULL,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "peptide_vials" (
	"id" serial PRIMARY KEY NOT NULL,
	"peptide_id" integer NOT NULL,
	"components" jsonb NOT NULL,
	"water_ml" numeric(6, 2) NOT NULL,
	"untracked_units" numeric(10, 4) DEFAULT '0' NOT NULL,
	"mixed_on" date NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "peptides" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"dose_mg" numeric(10, 4) NOT NULL,
	"schedule" "peptide_schedule" DEFAULT 'none' NOT NULL,
	"interval_days" integer,
	"weekdays" integer[] DEFAULT '{}' NOT NULL,
	"start_date" date NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "peptide_doses" ADD CONSTRAINT "peptide_doses_vial_id_peptide_vials_id_fk" FOREIGN KEY ("vial_id") REFERENCES "public"."peptide_vials"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "peptide_vials" ADD CONSTRAINT "peptide_vials_peptide_id_peptides_id_fk" FOREIGN KEY ("peptide_id") REFERENCES "public"."peptides"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "peptide_doses_date_idx" ON "peptide_doses" USING btree ("date");