ALTER TABLE "users" ADD COLUMN "notify_removed" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "notify_status" boolean DEFAULT true NOT NULL;