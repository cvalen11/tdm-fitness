-- Remove the old (test-data-only) nutrition system: its tables and enum
-- types, which predate the current migration history.
DROP TABLE IF EXISTS "food_entries" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "foods" CASCADE;--> statement-breakpoint
DROP TABLE IF EXISTS "goals" CASCADE;--> statement-breakpoint
DROP TYPE IF EXISTS "food_source";--> statement-breakpoint
DROP TYPE IF EXISTS "meal_type";--> statement-breakpoint
DROP TYPE IF EXISTS "base_unit";--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."amount_unit" AS ENUM('serving', 'g');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."food_source" AS ENUM('manual', 'open_food_facts');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 CREATE TYPE "public"."meal" AS ENUM('breakfast', 'lunch', 'dinner', 'snack');
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "food_entries" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"meal" "meal" NOT NULL,
	"food_id" integer,
	"food_name" varchar(200) NOT NULL,
	"amount" numeric(8, 2) NOT NULL,
	"unit" "amount_unit" NOT NULL,
	"servings" numeric(8, 3) NOT NULL,
	"calories" numeric(8, 2) NOT NULL,
	"protein" numeric(8, 2) NOT NULL,
	"carbs" numeric(8, 2) NOT NULL,
	"fat" numeric(8, 2) NOT NULL,
	"fiber" numeric(8, 2),
	"sugar" numeric(8, 2),
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "foods" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(200) NOT NULL,
	"brand" varchar(200),
	"barcode" varchar(32),
	"source" "food_source" DEFAULT 'manual' NOT NULL,
	"serving_label" varchar(100) DEFAULT '1 serving' NOT NULL,
	"serving_grams" numeric(7, 2),
	"calories" numeric(7, 2) NOT NULL,
	"protein" numeric(7, 2) DEFAULT '0' NOT NULL,
	"carbs" numeric(7, 2) DEFAULT '0' NOT NULL,
	"fat" numeric(7, 2) DEFAULT '0' NOT NULL,
	"fiber" numeric(7, 2),
	"sugar" numeric(7, 2),
	"is_favorite" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "foods_barcode_unique" UNIQUE("barcode")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "nutrition_goals" (
	"id" integer PRIMARY KEY NOT NULL,
	"calories" integer,
	"protein" integer,
	"carbs" integer,
	"fat" integer,
	"fiber" integer,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "food_entries" ADD CONSTRAINT "food_entries_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "food_entries_date_idx" ON "food_entries" USING btree ("date");