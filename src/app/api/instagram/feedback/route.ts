import { z } from "zod";
import { config } from "@/lib/config";
import { DomainError } from "@/lib/core/errors";
import { requirePermission } from "@/lib/core/lists";
import { getDb } from "@/lib/db";
import { attribution } from "@/lib/instagram-attribution";
import { importInteraction } from "@/lib/instagram-import";
import { logger } from "@/lib/logger";
import { getCurrentUser } from "@/lib/session";

const interaction = z.discriminatedUnion("action", [
  attribution.extend({ action: z.enum(["shown", "discard"]) }),
  attribution.extend({ action: z.literal("map"), receipt: z.string().regex(/^[a-f0-9]{32}$/) }),
]);

// Never queue these best-effort signals ahead of the member's Server Actions.
export async function POST(request: Request) {
  try {
    if (config.productEvents && request.headers.get("origin") === new URL(config.appUrl).origin &&
        request.headers.get("content-type") === "application/json" && Number(request.headers.get("content-length")) <= 512) {
      const data = interaction.safeParse(await request.json().catch(() => null)).data;
      const user = data && await getCurrentUser();
      if (data && user) {
        if (data.action !== "discard") await requirePermission(await getDb(), data.list, user.id, "add");
        importInteraction({ owner: user.id, list: data.list, attempt: data.attempt }, data.action, data.action === "map" ? data.receipt : undefined);
      }
    }
  } catch (error) {
    if (!(error instanceof DomainError)) logger.warn("Instagram measurement skipped");
  }
  return new Response(null, { status: 204 });
}
