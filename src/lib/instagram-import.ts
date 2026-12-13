import { createHash, randomBytes } from "node:crypto";
import { after } from "next/server";
import { config } from "./config";
import type { PlaceInput } from "./core/places";
import { getDb } from "./db";
import { addCounts, observeImport, type Metric } from "./instagram-outcomes";
import { privateReviews } from "./instagram-review";
import { DomainError } from "./core/errors";
import { logger } from "./logger";

export function boxApiSettings() {
  const account = process.env.BOXAPI_ACCOUNT_ID?.trim();
  const secret = process.env.BOXAPI_WEBHOOK_SECRET;
  return account && secret?.trim() ? { account, secret } : null;
}

export function importsEnabled() {
  return process.env.BOXAPI_VENUE_IMPORT === "1" && !!boxApiSettings();
}

type State =
  | { status: "waiting" }
  | { status: "paired"; sender: string; timestamp: number }
  | { status: "ready"; query: string; tracking?: ReturnType<typeof trackShare> };

type Destination = { owner: string; list: string };
type Session = Destination & { expires: number; state: State; timer: NodeJS.Timeout };

// Route handlers and actions are bundled separately. This prototype runs in one Node worker.
declare global {
  var instagramImports: Map<string, Session> | undefined;
  var instagramSenderTimes: Map<string, { timestamp: number; timer: NodeJS.Timeout }> | undefined;
}
const sessions = globalThis.instagramImports ??= new Map<string, Session>();
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const ttl = 5 * 60_000;
const prefix = "BB-";
const senderTimes = globalThis.instagramSenderTimes ??= new Map<string, { timestamp: number; timer: NodeJS.Timeout }>();

// Keep ordering independent of session removal. A late code must never reopen a prior destination.
function rememberSender(sender: string, timestamp: number) {
  clearTimeout(senderTimes.get(sender)?.timer);
  const timer = setTimeout(() => senderTimes.delete(sender), ttl).unref();
  senderTimes.set(sender, { timestamp, timer });
}

export function isPairingCode(text: string) {
  return text.startsWith(prefix) && /^[\w-]{14}$/.test(text.slice(prefix.length));
}

function remove(key: string) {
  const session = sessions.get(key);
  if (session?.state.status === "ready") session.state.tracking?.candidate?.cancel();
  clearTimeout(session?.timer);
  sessions.delete(key);
}

export function startImport(destination: Destination) {
  if (!importsEnabled()) throw new DomainError("unavailable", "افزودن از اینستاگرام الان در دسترس نیست.");
  for (const [key, session] of sessions) {
    if (session.owner === destination.owner || session.expires <= Date.now()) remove(key);
  }
  // Reserve room for each outstanding code without ever evicting live ordering data.
  if (sessions.size >= 256 || sessions.size + senderTimes.size >= 1024) {
    logger.warn("Instagram import capacity reached");
    return null;
  }
  const code = prefix + randomBytes(10).toString("base64url");
  const key = digest(code);
  const timer = setTimeout(() => remove(key), ttl).unref();
  sessions.set(key, { ...destination, expires: Date.now() + ttl, state: { status: "waiting" }, timer });
  return { code, key };
}

type ImportResult =
  | { status: "expired" }
  | { status: "waiting" | "paired" }
  | { status: "ready"; query: string; attempt?: string };

export function readImport({ owner, list, key, cancel }: Destination & { key: string; cancel?: boolean }): ImportResult {
  const session = sessions.get(key);
  if (!session || session.owner !== owner || session.list !== list) return { status: "expired" };
  if (cancel || !importsEnabled() || session.expires <= Date.now()) {
    remove(key);
    return { status: "expired" };
  }
  // Checking twice after a lost response must return the same result and never consume a second share.
  if (session.state.status !== "ready") return { status: session.state.status };
  const { query, tracking } = session.state;
  if (!tracking || mode() === "off") return { status: "ready", query };
  tracking.observation.returned();
  return { status: "ready", query, attempt: tracking.id };
}

export type IncomingShare = {
  sender: string; timestamp: number; text: string; titles: string[];
  source?: "post" | "reel" | "multiple"; url?: string;
};

type Tracking = Destination & { attempt?: string };

function mode() {
  const value = process.env.INSTAGRAM_FEEDBACK;
  return config.productEvents && importsEnabled() && (value === "aggregate" || value === "review") ? value : "off";
}

function count(keys: Metric[]) {
  try {
    after(async () => {
      try {
        if (mode() !== "off") await addCounts(await getDb(), keys);
      } catch {
        logger.warn("Instagram totals unavailable");
      }
    });
  } catch {
    logger.warn("Instagram totals scheduling failed");
  }
}

function trackShare(message: IncomingShare, query: string, ambiguous: boolean) {
  const setting = mode();
  if (setting === "off" || !message.source) return;
  try {
    const extraction = ambiguous ? "ambiguous" : query ? "suggestion" : message.titles[0]?.trim() ? "empty" : "missingTitle";
    const observation = observeImport({ query, source: message.source, extraction, count });
    const candidate = setting === "review" && message.source !== "multiple" && message.url
      ? privateReviews.candidate(message.url, Math.min(message.timestamp, Date.now())) : undefined;
    return { id: randomBytes(16).toString("hex"), observation, candidate };
  } catch {
    logger.warn("Instagram measurement skipped");
  }
}

function feedback({ owner, list, attempt }: Tracking) {
  if (!attempt || mode() === "off") return;
  for (const session of sessions.values()) {
    if (session.owner === owner && session.list === list && session.expires > Date.now() &&
        session.state.status === "ready" && session.state.tracking?.id === attempt) return session.state.tracking;
  }
}

export function observeSearch(context: Tracking, query: string) {
  const tracking = feedback(context);
  if (!tracking) return;
  const search = tracking.observation.search(query);
  return {
    failed() { if (feedback(context) === tracking) return search.failed(); },
    empty() { if (feedback(context) === tracking) return search.empty(); },
    results(rows: Parameters<typeof search.results>[0]) {
      if (feedback(context) === tracking) return search.results(rows);
    },
  };
}

export function importInteraction(context: Tracking, action: "shown" | "discard" | "map", receipt?: string) {
  const tracking = feedback(context);
  if (!tracking) return;
  if (action === "map") {
    if (receipt) tracking.observation.acknowledge(receipt);
  } else if (action === "shown") tracking.observation.shown();
  else {
    for (const [key, session] of sessions) {
      if (session.state.status === "ready" && session.state.tracking === tracking) remove(key);
    }
  }
}

export function observeSave(context: Tracking, proof: string, place: PlaceInput) {
  const tracking = feedback(context);
  const reason = tracking?.observation.save(proof, place);
  if (!tracking?.candidate || !tracking.observation.completed()) return;
  const submit = tracking.candidate;
  tracking.candidate = undefined;
  if (reason && mode() === "review") {
    after(() => { if (mode() === "review") submit(reason); else submit.cancel(); });
  } else submit.cancel();
}

/** Called only for opted-in, authenticated messages from the configured account. */
export function receiveInstagram(message: IncomingShare) {
  const { timestamp, text, titles } = message;
  const now = Date.now();
  if (timestamp > now + 30_000 || timestamp < now - ttl) return;
  const sender = digest(message.sender);
  if (timestamp <= (senderTimes.get(sender)?.timestamp ?? 0)) return;
  if (isPairingCode(text)) {
    const session = sessions.get(digest(text));
    if (!session || session.state.status !== "waiting" || session.expires <= now) return;
    for (const [key, old] of sessions) {
      if (old.state.status === "paired" && old.state.sender === sender) {
        remove(key);
      }
    }
    rememberSender(sender, timestamp);
    session.state = { status: "paired", sender, timestamp };
    return;
  }
  if (!titles.length) return;
  for (const session of sessions.values()) {
    const state = session.state;
    if (state.status !== "paired" || state.sender !== sender || timestamp <= state.timestamp || session.expires <= now) continue;
    rememberSender(sender, timestamp);
    const { query, ambiguous } = titles.length === 1 ? extract(titles[0]) : { query: "", ambiguous: true };
    session.state = { status: "ready", query, tracking: trackShare(message, query, ambiguous) };
    return;
  }
}

const category = /(?:^| )(کافه رستوران|کافه|رستوران|قهوه خانه|پیتزا|فست فود|caf[eé]|restaurant|coffee shop|bakery)(?= |$)/giu;
const label = /^(?:📍|(?:نام مکان|اسم جا|نام رستوران|نام کافه|venue|place)\s*[:：])\s*/iu;

// Return a short, editable search term. Never fall back to forwarding the caption.
export function venueQuery(title: string): string {
  return extract(title).query;
}

function extract(title: string) {
  const names = new Set<string>();
  const normalized = title.normalize("NFKC");
  if (normalized.includes(prefix)) return { query: "", ambiguous: false };
  const parts = normalized.slice(0, 2048)
    .replace(/ك/g, "ک").replace(/[يى]/g, "ی")
    .replace(/[\u064B-\u065F\u0640\u200E\u200F]/g, "")
    .split(/\s+[-–—]\s+|[\r\n|•،,☕]|(?=[📍#])/u);
  for (const part of parts) {
    const clean = part.replace(/[_\u200C\s]+/g, " ").trim();
    const name = clean.replace(label, "").replace(/^#/, "").split("@")[0].trim();
    const categories = [...name.matchAll(category)];
    if (categories.length > 1) return { query: "", ambiguous: true };
    const kind = categories[0]?.[1];
    if (!label.test(clean) && !(kind && (name.startsWith(kind + " ") || name.endsWith(" " + kind)))) continue;
    if (/^(?:follow|subscribe|like|share|click|tag|save|فالو|لایک|سابسکرایب|کلیک|ذخیره)(?: |$)/iu.test(name)) continue;
    if (name === kind || name.length < 3 || name.length > 58 || name.split(" ").length > 6 ||
        !/^[\p{L}\p{M}\p{Nd} &'-]+$/u.test(name) || !/\p{L}/u.test(name) ||
        /(?:\p{Nd} *){6}|(?:^| )(?:رو|را|این|بهترین|بریم|توی|برای|هست|است|داریم)(?: |$)/u.test(name)) continue;
    names.add(name);
  }
  return { query: names.size === 1 ? [...names][0] : "", ambiguous: names.size > 1 };
}
