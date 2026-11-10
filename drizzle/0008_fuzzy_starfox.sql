ALTER TABLE "places" ADD CONSTRAINT "places_id_list_unique" UNIQUE("id","list_id");
--> statement-breakpoint
ALTER TABLE "want_intents" ADD CONSTRAINT "want_intents_place_list_fk" FOREIGN KEY ("place_id","list_id") REFERENCES "public"."places"("id","list_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wants" ADD CONSTRAINT "wants_place_list_fk" FOREIGN KEY ("place_id","list_id") REFERENCES "public"."places"("id","list_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "want_intents" DROP CONSTRAINT "want_intents_place_id_places_id_fk";
--> statement-breakpoint
ALTER TABLE "wants" DROP CONSTRAINT "wants_place_id_places_id_fk";
