import type { Event } from "@sentry/nextjs";

const FILTERED = "[Filtered]";
const D = "[0-9۰-۹٠-٩]";

/** Fields whose whole value is personal, whatever it looks like. */
const SENSITIVE_KEY = /pass(word|wd)|pwd|secret|token|cookie|authorization|session|otp|^code$|email|phone|mobile/i;
/** The SDK's own identifiers and build data: scrubbing them would break the event, and they hold nothing personal. */
const KEEP_KEYS = new Set(["event_id", "trace_id", "span_id", "parent_span_id", "sdk", "modules", "debug_meta"]);
const FRAME_VALUES = new Set(["vars", "pre_context", "context_line", "post_context"]);
const MAX_DEPTH = 12;

const TEXT_RULES: [RegExp, string][] = [
  // a database driver repeats the query's values after this label
  [/\bparams:[^\n]*/g, `params: ${FILTERED}`],
  [/\b(set-cookie|cookie|authorization)\b\s*[:=][^\n]*/gi, `$1: ${FILTERED}`],
  [/\?[^\s"'=#]+=[^\s"'#]*/g, `?${FILTERED}`],
  [/\/join\/[^/?#\s"']+/g, `/join/${FILTERED}`],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, FILTERED],
  [new RegExp(String.raw`(?<!${D})(?:(?:\+|00)98|[0۰٠])[\s-]?[9۹٩]${D}{2}[\s-]?${D}{3}[\s-]?${D}{4}(?!${D})`, "g"), FILTERED],
  [new RegExp(String.raw`\+${D}(?:[\s-]?${D}){8,13}(?!${D})`, "g"), FILTERED],
  [/\b(bearer)\s+[^\s"',;]+/gi, `$1 ${FILTERED}`],
  [/([\w-]*(?:pass(?:word|wd)|pwd|secret|token|session|otp|code|email|phone|mobile)[\w-]*["']?\s*[:=]\s*["']?)[^\s&"',;}]+/gi, `$1${FILTERED}`],
  [new RegExp(String.raw`(code|otp|کد)\s+${D}{4,8}(?!${D})`, "gi"), `$1 ${FILTERED}`],
  // session tokens and the like: long, unbroken, and never ordinary text
  [/\b[A-Za-z0-9_-]{32,}\b/g, FILTERED],
];

function scrubText(text: string): string {
  return TEXT_RULES.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
}

function scrubStacktrace(stacktrace: unknown): unknown {
  const { frames } = (stacktrace ?? {}) as { frames?: Record<string, unknown>[] };
  if (!frames) return stacktrace;
  // the lines around a frame and its variables can hold values, and the frame's position is enough to find the bug
  const kept = frames.map((frame) => Object.fromEntries(Object.entries(frame).filter(([key]) => !FRAME_VALUES.has(key))));
  return { ...(stacktrace as object), frames: kept };
}

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") return scrubText(value);
  if (typeof value !== "object" || value === null) return value;
  if (depth >= MAX_DEPTH) return FILTERED;
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      if (KEEP_KEYS.has(key)) return [key, item];
      if (key === "stacktrace") return [key, scrubStacktrace(item)];
      if (SENSITIVE_KEY.test(key)) return [key, FILTERED];
      return [key, scrubValue(item, depth + 1)];
    }),
  );
}

/** Returns a copy of an error event that is safe to send: no personal data, and the stack trace intact. */
export function scrubEvent<E extends Event>(event: E): E {
  const scrubbed = scrubValue(event, 0) as E;
  delete scrubbed.user;
  if (event.request) {
    const { method, url } = event.request;
    scrubbed.request = { ...(method && { method }), ...(url && { url: scrubText(url) }) };
  }
  return scrubbed;
}
