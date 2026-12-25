CREATE TABLE IF NOT EXISTS "app_settings" (
	"id" integer PRIMARY KEY NOT NULL,
	"weekly_goal" integer DEFAULT 3 NOT NULL,
	"rest_seconds" integer DEFAULT 120 NOT NULL,
	"bar_weight" integer DEFAULT 45 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "saved_meal_items" (
	"id" serial PRIMARY KEY NOT NULL,
	"saved_meal_id" integer NOT NULL,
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
	"sugar" numeric(8, 2)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "saved_meals" (
	"id" serial PRIMARY KEY NOT NULL,
	"name" varchar(100) NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workouts" ADD COLUMN "finished_at" timestamp;--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "saved_meal_items" ADD CONSTRAINT "saved_meal_items_saved_meal_id_saved_meals_id_fk" FOREIGN KEY ("saved_meal_id") REFERENCES "public"."saved_meals"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "saved_meal_items" ADD CONSTRAINT "saved_meal_items_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE set null ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
-- Workouts from before this column existed count as finished. Matching
-- created_at means "length unknown", so no duration is shown for them.
UPDATE "workouts" SET "finished_at" = "created_at";
