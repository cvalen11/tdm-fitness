DO $$ BEGIN
 CREATE TYPE "public"."base_unit" AS ENUM('g', 'ml');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."food_source" AS ENUM('custom', 'open_food_facts');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."meal_type" AS ENUM('breakfast', 'lunch', 'dinner', 'snack', 'other');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "food_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"food_id" integer NOT NULL,
	"quantity" numeric(10, 2) NOT NULL,
	"unit" varchar(20) NOT NULL,
	"meal_type" "meal_type" DEFAULT 'other' NOT NULL,
	"notes" text,
	"snapshot_calories" numeric(10, 2) NOT NULL,
	"snapshot_protein" numeric(10, 2) NOT NULL,
	"snapshot_fat" numeric(10, 2) NOT NULL,
	"snapshot_carbs" numeric(10, 2) NOT NULL,
	"timestamp" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "foods" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(255) NOT NULL,
	"source" "food_source" DEFAULT 'custom' NOT NULL,
	"barcode" varchar(100),
	"base_unit" "base_unit" DEFAULT 'g' NOT NULL,
	"serving_size" numeric(10, 2) DEFAULT 100 NOT NULL,
	"serving_description" varchar(50),
	"calories" numeric(10, 2) DEFAULT 0 NOT NULL,
	"protein" numeric(10, 2) DEFAULT 0 NOT NULL,
	"fat" numeric(10, 2) DEFAULT 0 NOT NULL,
	"carbs" numeric(10, 2) DEFAULT 0 NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "goals" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"calories" numeric(10, 2) NOT NULL,
	"protein" numeric(10, 2) NOT NULL,
	"fat" numeric(10, 2) NOT NULL,
	"carbs" numeric(10, 2) NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "food_entries" ADD CONSTRAINT "food_entries_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE restrict ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
