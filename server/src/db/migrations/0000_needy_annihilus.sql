CREATE TYPE "public"."actor_kind" AS ENUM('PROFILE', 'ADMIN', 'SYSTEM');--> statement-breakpoint
CREATE TYPE "public"."cell_state" AS ENUM('ACTIVE', 'COMPLETED', 'DISABLED');--> statement-breakpoint
CREATE TYPE "public"."profile_id" AS ENUM('P1', 'P2', 'P3', 'P4');--> statement-breakpoint
CREATE TYPE "public"."source" AS ENUM('WEB', 'PLUGIN', 'SYSTEM');--> statement-breakpoint
CREATE TYPE "public"."team" AS ENUM('RED', 'GREEN');--> statement-breakpoint
CREATE TYPE "public"."tier" AS ENUM('EASY', 'MEDIUM', 'HARD', 'ELITE', 'MASTER');--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "boards" (
	"round_id" integer NOT NULL,
	"team" "team" NOT NULL,
	"size" integer NOT NULL,
	"cells" jsonb NOT NULL,
	"rerolls_used" integer DEFAULT 0 NOT NULL,
	"disables_used" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "boards_round_id_team_pk" PRIMARY KEY("round_id","team")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "current_rounds" (
	"tier" "tier" PRIMARY KEY NOT NULL,
	"round_id" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "events" (
	"id" serial PRIMARY KEY NOT NULL,
	"ts" timestamp with time zone DEFAULT now() NOT NULL,
	"actor_kind" "actor_kind" NOT NULL,
	"actor_profile_id" "profile_id",
	"source" "source" NOT NULL,
	"type" text NOT NULL,
	"message" text NOT NULL,
	"payload" jsonb
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pool_order" (
	"tier" "tier" NOT NULL,
	"task_id" integer NOT NULL,
	"order_idx" integer NOT NULL,
	CONSTRAINT "pool_order_tier_task_id_pk" PRIMARY KEY("tier","task_id")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "profiles" (
	"id" "profile_id" PRIMARY KEY NOT NULL,
	"team" "team" NOT NULL,
	"display_name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rounds" (
	"id" serial PRIMARY KEY NOT NULL,
	"tier" "tier" NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"ended_at" timestamp with time zone,
	"winner_team" "team"
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "tasks" (
	"id" integer PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"tier" "tier" NOT NULL,
	"area" text NOT NULL,
	"varbit_id" integer,
	"skill" text,
	"banned" boolean DEFAULT false NOT NULL,
	"enabled_area" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "team_task_state" (
	"team" "team" NOT NULL,
	"task_id" integer NOT NULL,
	"state" "cell_state" NOT NULL,
	"completed_by_profile" "profile_id",
	"completed_at" timestamp with time zone,
	CONSTRAINT "team_task_state_team_task_id_pk" PRIMARY KEY("team","task_id")
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "boards" ADD CONSTRAINT "boards_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "current_rounds" ADD CONSTRAINT "current_rounds_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pool_order" ADD CONSTRAINT "pool_order_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "team_task_state" ADD CONSTRAINT "team_task_state_task_id_tasks_id_fk" FOREIGN KEY ("task_id") REFERENCES "public"."tasks"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "pool_order_tier_idx" ON "pool_order" USING btree ("tier","order_idx");