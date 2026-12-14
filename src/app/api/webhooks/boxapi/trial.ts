import { createHash } from "node:crypto";
import { inboxCode } from "@/lib/inbox-contract";
import type { Delivery as InboxDelivery } from "@/lib/core/inbox";
import { z } from "zod";
import { importsEnabled, isPairingCode, receiveInstagram, type IncomingShare } from "@/lib/instagram-import";

const attachment = z.object({
  type: z.enum(["ig_reel", "ig_post"]),
  payload: z.object({ url: z.string().catch(""), title: z.string().catch("") }).catch({ url: "", title: "" }),
});

const entry = z.object({
  sender: z.object({ id: z.string().trim().min(1) }).nullish().catch(null),
  timestamp: z.int().positive().optional().catch(undefined),
  message: z.object({
    mid: z.string().trim().min(1).optional().catch(undefined),
    text: z.string().optional().catch(undefined),
    is_echo: z.literal(false).optional(),
    is_self: z.literal(false).optional(),
    attachments: z.array(z.unknown()).default([]),
  }),
});

const envelope = z.object({
  event_id: z.string().trim().min(1),
  event_type: z.literal("messaging"),
  account_id: z.string(),
  data: z.union([
    z.object({ messaging: z.array(z.unknown()) }),
    z.object({ message: z.unknown(), sender: z.unknown().optional(), timestamp: z.unknown().optional() })
      .transform((item) => ({ messaging: [item] })),
  ]),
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

type Delivery = { event: unknown; account: string; inbox?: InboxDelivery[] };

function summarize({ event, account, inbox }: Delivery) {
  const parsed = envelope.safeParse(event);
  if (!parsed.success || parsed.data.account_id !== account) return;
  const counts = { events: 1, retries: 0, reels: 0, posts: 0, links: 0, titles: 0 };
  const { data } = parsed.data;
  const imports: IncomingShare[] = [];
  const enabled = importsEnabled();
  for (const [index, item] of data.messaging.entries()) {
    const current = entry.safeParse(item);
    if (!current.success) continue;
    const titles: string[] = [];
    const attachments: InboxDelivery["attachments"] = [];
    for (const candidate of current.data.message.attachments) {
      const result = attachment.safeParse(candidate);
      if (!result.success) continue;
      const { type, payload } = result.data;
      if (type === "ig_reel") counts.reels++;
      else counts.posts++;
      if (permalink(payload.url)) counts.links++;
      if (payload.title.trim()) counts.titles++;
      titles.push(payload.title);
      attachments.push(payload);
    }
    const { sender, timestamp, message } = current.data;
    const text = message.text?.trim() ?? "";
    if (sender && timestamp && (titles.length || inboxCode.test(text))) {
      inbox?.push({ sender: sender.id, timestamp, text, attachments,
        key: message.mid ? "mid:" + message.mid : JSON.stringify([parsed.data.event_id, index]) });
    }
    if (enabled && sender && timestamp && (titles.length || isPairingCode(text))) {
      imports.push({ sender: sender.id, timestamp, text, titles });
    }
  }
  if (!counts.reels && !counts.posts && !imports.length) return;
  const key = createHash("sha256").update(JSON.stringify([account, parsed.data.event_id])).digest("hex");
  return { key, counts, imports };
}

export function recordDelivery(input: Delivery) {
  const summary = summarize(input);
  if (!summary) return;
  const shared = summary.counts.reels + summary.counts.posts > 0;
  if (checkAndRecordDelivery(summary.key)) {
    if (!shared) return;
    return { events: 0, retries: 1, reels: 0, posts: 0, links: 0, titles: 0 };
  }
  for (const entry of summary.imports) {
    receiveInstagram(entry);
  }
  if (shared) return summary.counts;
}
