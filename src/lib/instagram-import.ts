import { createHash, randomBytes } from "node:crypto";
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
  | { status: "ready"; query: string };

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
  clearTimeout(sessions.get(key)?.timer);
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
  const timer = setTimeout(() => sessions.delete(key), ttl).unref();
  sessions.set(key, { ...destination, expires: Date.now() + ttl, state: { status: "waiting" }, timer });
  return { code, key };
}

type ImportResult =
  | { status: "expired" }
  | { status: "waiting" | "paired" }
  | { status: "ready"; query: string };

export function readImport({ owner, list, key, cancel }: Destination & { key: string; cancel?: boolean }): ImportResult {
  const session = sessions.get(key);
  if (!session || session.owner !== owner || session.list !== list) return { status: "expired" };
  if (cancel || !importsEnabled() || session.expires <= Date.now()) {
    remove(key);
    return { status: "expired" };
  }
  // Checking twice after a lost response must return the same result and never consume a second share.
  return session.state.status === "ready" ? session.state : { status: session.state.status };
}

export type IncomingShare = { sender: string; timestamp: number; text: string; titles: string[] };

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
    session.state = { status: "ready", query: titles.length === 1 ? venueQuery(titles[0]) : "" };
    return;
  }
}

const category = /(?:^| )(کافه رستوران|کافه|رستوران|قهوه خانه|پیتزا|فست فود|caf[eé]|restaurant|coffee shop|bakery)(?= |$)/giu;
const label = /^(?:📍|(?:نام مکان|اسم جا|نام رستوران|نام کافه|venue|place)\s*[:：])\s*/iu;

// Return a short, editable search term. Never fall back to forwarding the caption.
export function venueQuery(title: string): string {
  const names = new Set<string>();
  const normalized = title.normalize("NFKC");
  if (normalized.includes(prefix)) return "";
  const parts = normalized.slice(0, 2048)
    .replace(/ك/g, "ک").replace(/[يى]/g, "ی")
    .replace(/[\u064B-\u065F\u0640\u200E\u200F]/g, "")
    .split(/\s+[-–—]\s+|[\r\n|•،,☕]|(?=[📍#])/u);
  for (const part of parts) {
    const clean = part.replace(/[_\u200C\s]+/g, " ").trim();
    const name = clean.replace(label, "").replace(/^#/, "").split("@")[0].trim();
    const categories = [...name.matchAll(category)];
    if (categories.length > 1) return "";
    const kind = categories[0]?.[1];
    if (!label.test(clean) && !(kind && (name.startsWith(kind + " ") || name.endsWith(" " + kind)))) continue;
    if (/^(?:follow|subscribe|like|share|click|tag|save|فالو|لایک|سابسکرایب|کلیک|ذخیره)(?: |$)/iu.test(name)) continue;
    if (name === kind || name.length < 3 || name.length > 58 || name.split(" ").length > 6 ||
        !/^[\p{L}\p{M}\p{Nd} &'-]+$/u.test(name) || !/\p{L}/u.test(name) ||
        /(?:\p{Nd} *){6}|(?:^| )(?:رو|را|این|بهترین|بریم|توی|برای|هست|است|داریم)(?: |$)/u.test(name)) continue;
    names.add(name);
  }
  return names.size === 1 ? [...names][0] : "";
}
