CREATE TABLE "cardio_sessions" (
	"id" serial PRIMARY KEY NOT NULL,
	"date" date NOT NULL,
	"activity" varchar(30) NOT NULL,
	"duration_seconds" integer NOT NULL,
	"distance" numeric(8, 2),
	"level" numeric(4, 1),
	"floors" integer,
	"speed" numeric(4, 1),
	"incline" numeric(4, 1),
	"rounds" integer,
	"work_seconds" integer,
	"rest_seconds" integer,
	"best_seconds" numeric(6, 2),
	"effort" integer,
	"heart_rate" integer,
	"calories" integer,
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "cardio_sessions_date_idx" ON "cardio_sessions" USING btree ("date");