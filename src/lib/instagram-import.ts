import { createHash, randomBytes } from "node:crypto";
import { DomainError } from "./core/errors";

export function importsEnabled() {
  return process.env.BOXAPI_VENUE_IMPORT === "1" &&
    !!process.env.BOXAPI_ACCOUNT_ID?.trim() && !!process.env.BOXAPI_WEBHOOK_SECRET?.trim();
}

type State =
  | { status: "waiting" }
  | { status: "paired"; sender: string; timestamp: number }
  | { status: "ready"; query: string };

type Session = { owner: string; list: string; expires: number; state: State };

// Route handlers and actions are bundled separately. This prototype runs in one Node worker.
const host = globalThis as typeof globalThis & { instagramImports?: Map<string, Session> };
const sessions = host.instagramImports ??= new Map<string, Session>();
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const ttl = 5 * 60_000;

export function startImport(owner: string, list: string) {
  if (!importsEnabled()) throw new DomainError("unavailable", "افزودن از اینستاگرام الان در دسترس نیست.");
  for (const [key, session] of sessions) {
    if (session.owner === owner || session.expires <= Date.now()) sessions.delete(key);
  }
  if (sessions.size >= 256) throw new DomainError("rate_limited", "چند دقیقه دیگه دوباره امتحان کن.");
  const code = "BB-" + randomBytes(10).toString("base64url");
  const key = digest(code);
  sessions.set(key, { owner, list, expires: Date.now() + ttl, state: { status: "waiting" } });
  setTimeout(() => sessions.delete(key), ttl).unref();
  return code;
}

export type ImportResult =
  | { status: "expired" }
  | { status: "waiting" | "paired" }
  | { status: "ready"; query: string };

export function readImport(owner: string, list: string, code: string, cancel = false): ImportResult {
  const key = digest(code);
  const session = sessions.get(key);
  if (!session || session.owner !== owner || session.list !== list) return { status: "expired" };
  if (cancel || !importsEnabled() || session.expires <= Date.now()) {
    sessions.delete(key);
    return { status: "expired" };
  }
  if (session.state.status === "ready") {
    sessions.delete(key);
    return session.state;
  }
  return { status: session.state.status };
}

/** Only called for authenticated messages from the configured account. */
export function receiveInstagram(senderId: string, timestamp: number, text: string, titles: string[]) {
  if (!importsEnabled() || !senderId || !Number.isSafeInteger(timestamp) || timestamp > Date.now() + 30_000) return;
  const sender = digest(senderId);
  const now = Date.now();
  if (/^BB-[\w-]{14}$/.test(text)) {
    const session = sessions.get(digest(text));
    if (!session || session.state.status !== "waiting" || session.expires <= now) return;
    for (const [key, old] of sessions) {
      if (old.state.status === "paired" && old.state.sender === sender) sessions.delete(key);
    }
    session.state = { status: "paired", sender, timestamp };
  }
  if (!titles.length) return;
  for (const session of sessions.values()) {
    const state = session.state;
    if (state.status !== "paired" || state.sender !== sender || timestamp < state.timestamp || session.expires <= now) continue;
    session.state = { status: "ready", query: titles.length === 1 ? venueQuery(titles[0]) : "" };
    return;
  }
}

// Return a short, editable search term. Never fall back to forwarding the caption.
export function venueQuery(title: string): string {
  const names = new Set<string>();
  for (const line of title.slice(0, 2048).normalize("NFKC").split(/\r?\n/)) {
    const clean = line.replace(/ك/g, "ک").replace(/[يى]/g, "ی")
      .replace(/[\u064B-\u065F\u0640\u200E\u200F]/g, "")
      .replace(/[_\u200C\s]+/g, " ").trim();
    const label = /^(?:📍|(?:نام مکان|اسم جا|نام رستوران|نام کافه|venue|place)\s*[:：])\s*/iu;
    const name = clean.replace(label, "").replace(/^#/, "")
      .split(/\s+[-–—]\s+|[|•،,#@📍☕]/u)[0].trim();
    const category = /^(?:کافه|رستوران|کافه رستوران|قهوه خانه|پیتزا|فست فود|caf[eé]|restaurant|coffee shop|bakery)$/iu;
    if (!label.test(clean) && !/^(?:کافه|رستوران|قهوه خانه|پیتزا|فست فود|caf[eé]|restaurant|coffee shop|bakery)[: ]\s*\S| (?:caf[eé]|restaurant|coffee shop|bakery)$/iu.test(name)) continue;
    if (category.test(name) || name.length < 3 || name.length > 58 || name.split(" ").length > 6 ||
        !/^[\p{L}\p{M}\p{Nd} &'-]+$/u.test(name) || !/\p{L}/u.test(name) ||
        /(?:\p{Nd} *){6}|(?:^| )(?:رو|را|این|بهترین|بریم|توی|برای|هست|است|داریم)(?: |$)/u.test(name)) continue;
    names.add(name);
  }
  return names.size === 1 ? [...names][0] : "";
}
