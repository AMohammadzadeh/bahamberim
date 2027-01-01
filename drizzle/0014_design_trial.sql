CREATE TABLE "design_trial" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"user_id" text NOT NULL,
	"enabled" boolean DEFAULT false NOT NULL,
	"prefers_new" boolean DEFAULT true NOT NULL,
	CONSTRAINT "single_design_trial" CHECK ("design_trial"."id" = 1)
);
--> statement-breakpoint
ALTER TABLE "design_trial" ADD CONSTRAINT "design_trial_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;