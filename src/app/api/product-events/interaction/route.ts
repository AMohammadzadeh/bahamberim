import { isAnalyticsRequest } from "@/lib/acquisition";
import { config } from "@/lib/config";
import { recordInteraction } from "@/lib/core/interactions";
import { getDb } from "@/lib/db";
import { withProductEvents } from "@/lib/product-event-request";
import { getCurrentUser } from "@/lib/session";

export async function POST(request: Request) {
  if (config.productEvents && request.headers.get("origin") === new URL(config.appUrl).origin &&
      request.headers.get("content-type") === "application/json" && isAnalyticsRequest(request.headers)) {
    try {
      const user = await getCurrentUser();
      if (user) {
        const input: unknown = await request.json();
        await withProductEvents(async () => recordInteraction(await getDb(), user.id, input));
      }
    } catch {
      // Invalid, unauthorized or unavailable. Never echo the body or expose membership.
    }
  }
  return new Response(null, { status: 204 });
}
