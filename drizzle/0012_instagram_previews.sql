ALTER TABLE "inbox_items" ADD COLUMN "cover" text;--> statement-breakpoint
ALTER TABLE "inbox_items" ADD COLUMN "preview_attempt" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "instagram_origins" ADD COLUMN "cover" text;