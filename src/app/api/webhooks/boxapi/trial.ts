import { createHash } from "node:crypto";
import { z } from "zod";

const attachment = z.object({
  type: z.enum(["ig_reel", "ig_post"]),
  payload: z.object({ url: z.string().catch(""), title: z.string().catch("") }).catch({ url: "", title: "" }),
});

const entry = z.object({
  message: z.object({
    is_echo: z.literal(false).optional(),
    is_self: z.literal(false).optional(),
    attachments: z.array(z.unknown()),
  }),
});

const envelope = z.object({
  event_id: z.string().trim().min(1),
  event_type: z.literal("messaging"),
  account_id: z.string(),
  data: z.union([z.object({ messaging: z.array(z.unknown()) }), z.object({ message: z.unknown() })]),
});

function permalink(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password &&
      ["www.instagram.com", "instagram.com"].includes(url.host) &&
      /^\/(?:reel|p)\/[\w-]+\/?$/.test(url.pathname);
  } catch {
    return false;
  }
}

// The trial runs on one worker. Keep only digests for the retry window.
const recent = new Map<string, number>();
function checkAndRecordDelivery(key: string) {
  const now = Date.now();
  for (const [digest, expires] of recent) {
    if (expires > now) break;
    recent.delete(digest);
  }
  if (recent.has(key)) return true;
  const oldest = recent.keys().next();
  if (recent.size >= 1024 && !oldest.done) recent.delete(oldest.value);
  recent.set(key, now + 600_000);
  return false;
}

type Delivery = { event: unknown; account: string };

function summarize({ event, account }: Delivery) {
  const parsed = envelope.safeParse(event);
  if (!parsed.success || parsed.data.account_id !== account) return;
  const counts = { events: 1, retries: 0, reels: 0, posts: 0, links: 0, titles: 0 };
  const { data } = parsed.data;
  const entries = "messaging" in data ? data.messaging : [data];
  for (const item of entries) {
    const current = entry.safeParse(item);
    if (!current.success) continue;
    for (const candidate of current.data.message.attachments) {
      const result = attachment.safeParse(candidate);
      if (!result.success) continue;
      const { type, payload } = result.data;
      if (type === "ig_reel") counts.reels++;
      else counts.posts++;
      if (permalink(payload.url)) counts.links++;
      if (payload.title.trim()) counts.titles++;
    }
  }
  if (!counts.reels && !counts.posts) return;
  const key = createHash("sha256").update(JSON.stringify([account, parsed.data.event_id])).digest("hex");
  return { key, counts };
}

export function recordDelivery(input: Delivery) {
  const summary = summarize(input);
  if (!summary) return;
  if (checkAndRecordDelivery(summary.key)) {
    return { events: 0, retries: 1, reels: 0, posts: 0, links: 0, titles: 0 };
  }
  return summary.counts;
}
