CREATE TABLE "inbox_items" (
	"id" text PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"delivery" text NOT NULL,
	"url" text,
	"query" text NOT NULL,
	"venue" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"removed_at" timestamp with time zone,
	CONSTRAINT "inbox_items_delivery_unique" UNIQUE("delivery")
);
--> statement-breakpoint
CREATE TABLE "inbox_members" (
	"owner" text PRIMARY KEY NOT NULL,
	"code" text,
	"issued_at" timestamp with time zone,
	"sender" text,
	"linked_at" timestamp with time zone,
	CONSTRAINT "inbox_members_code_unique" UNIQUE("code"),
	CONSTRAINT "inbox_members_sender_unique" UNIQUE("sender")
);
--> statement-breakpoint
CREATE TABLE "inbox_pilot" (
	"id" integer PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	CONSTRAINT "inbox_singleton" CHECK ("inbox_pilot"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "instagram_origins" (
	"place_id" text PRIMARY KEY NOT NULL,
	"url" text
);
--> statement-breakpoint
CREATE TABLE "transfer_receipts" (
	"id" text PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"entries" jsonb NOT NULL
);
--> statement-breakpoint
ALTER TABLE "inbox_items" ADD CONSTRAINT "inbox_items_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "inbox_members" ADD CONSTRAINT "inbox_members_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "instagram_origins" ADD CONSTRAINT "instagram_origins_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transfer_receipts" ADD CONSTRAINT "transfer_receipts_owner_users_id_fk" FOREIGN KEY ("owner") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "inbox_owner_idx" ON "inbox_items" USING btree ("owner","created_at");