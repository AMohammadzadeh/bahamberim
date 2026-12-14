import { createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { deliver, matchVenue, type Delivery } from "@/lib/core/inbox";
import { getDb } from "@/lib/db";
import { getPlaceSearch } from "@/lib/search-provider";
import { boxApiSettings } from "@/lib/instagram-import";
import { logger } from "@/lib/logger";
import { withRequestLogging } from "@/lib/request-log";
import { recordDelivery } from "./trial";

const respond = (status: number) => new Response(null, { status });

const MAX_BYTES = 64 * 1024;

async function readBody(request: Request) {
  if (Number(request.headers.get("content-length")) > MAX_BYTES) return null;
  const reader = request.body?.getReader();
  if (!reader) return Buffer.alloc(0);
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) return Buffer.concat(chunks, size);
    size += value.byteLength;
    if (size > MAX_BYTES) {
      void reader.cancel().catch(() => {});
      return null;
    }
    chunks.push(value);
  }
}

export async function POST(request: Request) {
  const settings = boxApiSettings();
  if (!settings) return respond(404);
  const { account, secret } = settings;

  const timestamp = request.headers.get("x-boxapi-timestamp");
  const signature = request.headers.get("x-boxapi-signature");
  if (!timestamp || !/^\d+$/.test(timestamp) || Math.abs(Date.now() / 1000 - Number(timestamp)) > 300 ||
      !signature || !/^sha256=[a-f0-9]{64}$/.test(signature)) return respond(401);

  const body = await readBody(request).catch(() => undefined);
  if (body === undefined) return respond(400);
  if (body === null) return respond(413);
  const expected = createHmac("sha256", secret).update(timestamp + ".").update(body).digest();
  if (!timingSafeEqual(expected, Buffer.from(signature.slice(7), "hex"))) return respond(401);

  let event: unknown;
  try {
    event = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(body));
  } catch {
    return respond(400);
  }
  const inbox: Delivery[] = [];
  const counts = recordDelivery({ event, account, inbox });
  if (inbox.length) {
    try {
      const db = await getDb();
      // Commit the entire batch before acknowledging, so a failed sibling cannot
      // strand already-inserted rows without scheduling their map lookup.
      const saved = await db.transaction(async (tx) => {
        const rows: Awaited<ReturnType<typeof deliver>> = [];
        for (const message of inbox) rows.push(...await deliver(tx, settings, message));
        return rows;
      });
      if (saved.some((row) => row.query)) {
        after(async () => {
          for (const row of saved) {
            try {
              await matchVenue(db, getPlaceSearch(), row);
            } catch {
              logger.warn("Inbox search deferred to manual selection");
            }
          }
        });
      }
    } catch {
      logger.warn("Inbox delivery failed");
      return respond(503);
    }
  }
  if (counts) await withRequestLogging(async () => logger.info("BoxAPI share trial", counts));
  return respond(200);
}
