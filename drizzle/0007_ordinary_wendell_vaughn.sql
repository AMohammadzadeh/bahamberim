CREATE TABLE "want_intents" (
	"place_id" text NOT NULL,
	"list_id" text NOT NULL,
	"user_id" text NOT NULL,
	"stream_id" text NOT NULL,
	"sequence" integer NOT NULL,
	"revision" integer NOT NULL,
	"level" text NOT NULL,
	CONSTRAINT "want_intents_place_id_user_id_pk" PRIMARY KEY("place_id","user_id"),
	CONSTRAINT "want_intent_level" CHECK ("want_intents"."level" in ('none', 'ordinary', 'strong'))
);
--> statement-breakpoint
CREATE TABLE "want_lifecycle" (
	"id" integer PRIMARY KEY NOT NULL,
	"active" boolean DEFAULT false NOT NULL,
	"converted_at" timestamp with time zone,
	CONSTRAINT "want_lifecycle_singleton" CHECK ("want_lifecycle"."id" = 1)
);
--> statement-breakpoint
CREATE TABLE "wants" (
	"place_id" text NOT NULL,
	"list_id" text NOT NULL,
	"user_id" text NOT NULL,
	"level" text NOT NULL,
	"source" text NOT NULL,
	CONSTRAINT "wants_place_id_user_id_pk" PRIMARY KEY("place_id","user_id"),
	CONSTRAINT "want_level" CHECK ("wants"."level" in ('ordinary', 'strong')),
	CONSTRAINT "want_source" CHECK ("wants"."source" in ('organic', 'imported'))
);
--> statement-breakpoint
ALTER TABLE "memberships" ADD COLUMN "want_generation" text DEFAULT gen_random_uuid()::text NOT NULL;--> statement-breakpoint
ALTER TABLE "places" ADD COLUMN "want_generation" text DEFAULT gen_random_uuid()::text NOT NULL;--> statement-breakpoint
ALTER TABLE "want_intents" ADD CONSTRAINT "want_intents_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "want_intents" ADD CONSTRAINT "want_intents_list_id_user_id_memberships_list_id_user_id_fk" FOREIGN KEY ("list_id","user_id") REFERENCES "public"."memberships"("list_id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wants" ADD CONSTRAINT "wants_place_id_places_id_fk" FOREIGN KEY ("place_id") REFERENCES "public"."places"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wants" ADD CONSTRAINT "wants_list_id_user_id_memberships_list_id_user_id_fk" FOREIGN KEY ("list_id","user_id") REFERENCES "public"."memberships"("list_id","user_id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
INSERT INTO want_lifecycle (id, active) VALUES (1, false);
--> statement-breakpoint
-- Installed here, NEVER executed by migration/startup. The operator tool calls this at #240.
CREATE FUNCTION activate_member_wants()
RETURNS TABLE (imported integer, skipped_creator integer, preserved integer, already_completed boolean)
LANGUAGE plpgsql AS $$
DECLARE completed timestamptz;
BEGIN
  SELECT converted_at INTO completed FROM want_lifecycle WHERE id = 1 FOR UPDATE;
  IF completed IS NOT NULL THEN
    UPDATE want_lifecycle SET active = true WHERE id = 1;
    RETURN QUERY SELECT 0, 0, 0, true;
    RETURN;
  END IF;
  -- Stabilize scope against membership removal, soft deletion and legacy writers.
  -- The runbook additionally drains old app versions before this operation.
  LOCK TABLE lists, places, memberships IN SHARE MODE;
  -- Backward-compatible output name: counts skipped PLACES, not distinct creators.
  SELECT count(*)::integer INTO skipped_creator
    FROM places p JOIN lists l ON l.id = p.list_id
    LEFT JOIN memberships m ON m.list_id = p.list_id AND m.user_id = p.created_by
    WHERE l.deleted_at IS NULL AND p.deleted_at IS NULL AND m.user_id IS NULL;
  SELECT count(*)::integer INTO preserved
    FROM places p JOIN lists l ON l.id = p.list_id
    JOIN memberships m ON m.list_id = p.list_id AND m.user_id = p.created_by
    WHERE l.deleted_at IS NULL AND p.deleted_at IS NULL
      AND (EXISTS (SELECT 1 FROM wants w WHERE w.place_id = p.id AND w.user_id = p.created_by)
        OR EXISTS (SELECT 1 FROM want_intents i WHERE i.place_id = p.id AND i.user_id = p.created_by));
  INSERT INTO wants (place_id, list_id, user_id, level, source)
    SELECT p.id, p.list_id, p.created_by, CASE WHEN p.priority = 'high' THEN 'strong' ELSE 'ordinary' END, 'imported'
    FROM places p JOIN lists l ON l.id = p.list_id
    JOIN memberships m ON m.list_id = p.list_id AND m.user_id = p.created_by
    WHERE l.deleted_at IS NULL AND p.deleted_at IS NULL
      AND NOT EXISTS (SELECT 1 FROM want_intents i WHERE i.place_id = p.id AND i.user_id = p.created_by)
    ON CONFLICT DO NOTHING;
  GET DIAGNOSTICS imported = ROW_COUNT;
  UPDATE want_lifecycle SET active = true, converted_at = now() WHERE id = 1;
  already_completed := false;
  RETURN NEXT;
END;
$$;
