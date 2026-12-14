CREATE TYPE "public"."resource_type" AS ENUM('ROOM', 'MEETING', 'EQUIPMENT');--> statement-breakpoint
ALTER TABLE "resources" ADD COLUMN "type" "resource_type" DEFAULT 'ROOM' NOT NULL;