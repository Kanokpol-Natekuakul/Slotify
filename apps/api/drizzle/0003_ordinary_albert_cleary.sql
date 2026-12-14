CREATE TYPE "public"."rate_kind" AS ENUM('MULTIPLIER', 'FIXED_RATE');--> statement-breakpoint
CREATE TABLE "rate_rules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"resource_id" uuid,
	"name" text NOT NULL,
	"days_of_week" integer[] NOT NULL,
	"start_minute" integer NOT NULL,
	"end_minute" integer NOT NULL,
	"kind" "rate_kind" NOT NULL,
	"value" integer NOT NULL,
	"priority" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "rate_rules_window" CHECK ("rate_rules"."start_minute" >= 0 and "rate_rules"."start_minute" < "rate_rules"."end_minute" and "rate_rules"."end_minute" <= 1440),
	CONSTRAINT "rate_rules_value" CHECK ("rate_rules"."value" >= 0)
);
--> statement-breakpoint
ALTER TABLE "rate_rules" ADD CONSTRAINT "rate_rules_resource_id_resources_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."resources"("id") ON DELETE cascade ON UPDATE no action;