ALTER TABLE "foods" ALTER COLUMN "serving_size" SET DEFAULT '100';--> statement-breakpoint
ALTER TABLE "foods" ALTER COLUMN "calories" SET DEFAULT '0';--> statement-breakpoint
ALTER TABLE "foods" ALTER COLUMN "protein" SET DEFAULT '0';--> statement-breakpoint
ALTER TABLE "foods" ALTER COLUMN "fat" SET DEFAULT '0';--> statement-breakpoint
ALTER TABLE "foods" ALTER COLUMN "carbs" SET DEFAULT '0';--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "unique_entry" ON "food_entries" USING btree ("food_id","quantity","unit","meal_type");