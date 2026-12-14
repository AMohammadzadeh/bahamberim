CREATE TABLE "inbox_pairing_cutoffs" (
	"key" text PRIMARY KEY NOT NULL,
	"cutoff" timestamp with time zone NOT NULL
);

--> statement-breakpoint
-- Preserve ordering across disconnect, revocation (including operator SQL) and account removal.
-- No account ID, raw sender or message is written here.
CREATE FUNCTION remember_inbox_disconnect() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.sender IS NOT NULL AND (TG_OP = 'DELETE' OR NEW.sender IS DISTINCT FROM OLD.sender) THEN
    INSERT INTO inbox_pairing_cutoffs (key, cutoff)
    VALUES (encode(sha256(convert_to(OLD.sender, 'UTF8')), 'hex'), greatest(clock_timestamp(), OLD.linked_at))
    ON CONFLICT (key) DO UPDATE SET cutoff = greatest(inbox_pairing_cutoffs.cutoff, excluded.cutoff);
  END IF;
  RETURN NULL;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER inbox_disconnect AFTER UPDATE OF sender OR DELETE ON inbox_members
  FOR EACH ROW EXECUTE FUNCTION remember_inbox_disconnect();
