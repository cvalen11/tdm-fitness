DO $$ BEGIN
  -- Drop the old enum type and recreate with correct values
  DROP TYPE IF EXISTS "public"."food_source" CASCADE;
  CREATE TYPE "public"."food_source" AS ENUM('custom', 'open_food_facts');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;