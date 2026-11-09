import { after } from "next/server";
import { parseBrowserEvent } from "@/lib/analytics/events";
import { plausibleConfig, prepareSend } from "@/lib/analytics/sender";

const MAX_BODY_BYTES = 2048;

/** Where the browser reports events, always answered at once; Plausible is only reached afterwards. */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204 });
  if (!plausibleConfig()) return done;
  if (request.headers.get("sec-fetch-site") === "cross-site") return done;
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return done;

  const event = parseBrowserEvent(await request.text().catch(() => ""));
  const send = event && prepareSend(event, request.headers);
  if (send) after(send);
  return done;
}
