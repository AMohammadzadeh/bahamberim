CREATE TABLE "recovery_approvals" (
	"user_id" text PRIMARY KEY NOT NULL,
	"digest" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "recovery_approvals_digest_unique" UNIQUE("digest")
);
--> statement-breakpoint
ALTER TABLE "recovery_approvals" ADD CONSTRAINT "recovery_approvals_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;