import type { Event } from "@sentry/nextjs";

const FILTERED = "[Filtered]";
const D = "[0-9۰-۹٠-٩]";

/** Fields whose whole value is personal, whatever it looks like. */
const SENSITIVE_KEY = /^params$|^pass$|pass(word|wd|phrase)|pwd|secret|token|cookie|authorization|session|otp|^code$|email|phone|mobile/i;
/** The SDK's own data, only at the places it writes them: scrubbing would break the event, and a field of the same name elsewhere gets no exception. */
const SDK_FIELDS = [
  ["sdk"],
  ["modules"],
  // a release is often a commit hash and a public key is always long hex; both would read as session tokens
  ["release"],
  ["sdkProcessingMetadata", "dynamicSamplingContext", "release"],
  ["sdkProcessingMetadata", "dynamicSamplingContext", "public_key"],
];
const SDK_IDS = [
  ["event_id"],
  ["contexts", "trace", "trace_id"],
  ["contexts", "trace", "span_id"],
  ["contexts", "trace", "parent_span_id"],
  ["sdkProcessingMetadata", "dynamicSamplingContext", "trace_id"],
];
const SDK_ID = /^[0-9a-f]{16,32}$/i;
const FRAME_VALUES = new Set(["vars", "pre_context", "context_line", "post_context"]);
const MAX_DEPTH = 12;

// a quoted value, possibly escaped inside a JSON string, or cut off before its closing quote
const QUOTED = String.raw`\\"(?:(?!\\").)*(?:\\")?|\\'(?:(?!\\').)*(?:\\')?|"(?:[^"\\\n]|\\.)*"?|'(?:[^'\\\n]|\\.)*'?`;
const LABEL_END = String.raw`[\w-]*\\?["']?\s*[:=]\s*`;

const TEXT_RULES: [RegExp, string][] = [
  // first, so no other rule cuts the value short; a passphrase can hold spaces, so an unquoted one runs to the end of the line
  [new RegExp(String.raw`(\bpass\b\\?["']?\s*[:=]\s*|[\w-]*(?:pass(?:word|wd|phrase)|pwd|secret)${LABEL_END})(?:${QUOTED}|[^\n]*)`, "gi"), `$1${FILTERED}`],
  // a database driver repeats the query's values after this label
  [/\bparams:[^\n]*/g, `params: ${FILTERED}`],
  [/\b(set-cookie|cookie|authorization)\b\s*[:=][^\n]*/gi, `$1: ${FILTERED}`],
  [/\?[^\s"'=#]+=[^\s"'#]*/g, `?${FILTERED}`],
  [/\/join\/[^/?#\s"']+/g, `/join/${FILTERED}`],
  [/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, FILTERED],
  [new RegExp(String.raw`(?<!${D})(?:(?:\+|00)98|[0۰٠])[\s-]?[9۹٩]${D}{2}[\s-]?${D}{3}[\s-]?${D}{4}(?!${D})`, "g"), FILTERED],
  [new RegExp(String.raw`\+${D}(?:[\s-]?${D}){8,13}(?!${D})`, "g"), FILTERED],
  [/\b(bearer)\s+[^\s"',;]+/gi, `$1 ${FILTERED}`],
  [new RegExp(String.raw`([\w-]*(?:token|session|otp|code|email|phone|mobile)${LABEL_END})(?:${QUOTED}|[^\s&"',;}]+)`, "gi"), `$1${FILTERED}`],
  [new RegExp(String.raw`(code|otp|کد)\s+${D}{4,8}(?!${D})`, "gi"), `$1 ${FILTERED}`],
  // session tokens and the like: long, unbroken, and never ordinary text; a hashed build file's name is the exception
  [/\b[A-Za-z0-9_-]{32,}\b(?!\.(?:m?js|css|map)\b)/g, FILTERED],
];

function scrubText(text: string): string {
  return TEXT_RULES.reduce((result, [pattern, replacement]) => result.replace(pattern, replacement), text);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Any field can be named stacktrace, so only a real list of frames is treated as one. */
function withoutFrameValues(stacktrace: unknown): unknown {
  if (!isRecord(stacktrace) || !Array.isArray(stacktrace.frames)) return stacktrace;
  // the lines around a frame and its variables can hold values, and the frame's position is enough to find the bug
  const frames = stacktrace.frames.map((frame: unknown) =>
    isRecord(frame) ? Object.fromEntries(Object.entries(frame).filter(([key]) => !FRAME_VALUES.has(key))) : frame,
  );
  return { ...stacktrace, frames };
}

function scrubValue(value: unknown, depth: number): unknown {
  if (typeof value === "string") return scrubText(value);
  // Keep the output JSON-only: a callable toJSON could reintroduce secrets after scrubbing.
  if (typeof value === "function" || typeof value === "symbol" || typeof value === "bigint") return FILTERED;
  if (typeof value !== "object" || value === null) return value;
  if (depth >= MAX_DEPTH) return FILTERED;
  if (value instanceof Error) return scrubValue({ ...value, name: value.name, message: value.message, stack: value.stack, cause: value.cause }, depth + 1);
  if (Array.isArray(value)) return value.map((item) => scrubValue(item, depth + 1));
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => {
      if (SENSITIVE_KEY.test(key)) return [scrubText(key), FILTERED];
      return [scrubText(key), scrubValue(key === "stacktrace" ? withoutFrameValues(item) : item, depth + 1)];
    }),
  );
}

function read(source: unknown, path: string[]): unknown {
  return path.reduce<unknown>((value, key) => (isRecord(value) ? value[key] : undefined), source);
}

function write(target: unknown, path: string[], value: unknown) {
  const parent = read(target, path.slice(0, -1));
  if (isRecord(parent)) parent[path[path.length - 1]] = value;
}

/** Returns a copy of an error event that is safe to send: no personal data, and the stack trace's positions intact. */
export function scrubEvent<E extends Event>(event: E): E {
  const scrubbed = scrubValue(event, 0) as E;
  delete scrubbed.user;
  // only useful with uploaded source maps, which this app does not have
  delete scrubbed.debug_meta;
  for (const path of SDK_FIELDS) {
    const field = read(event, path);
    if (field !== undefined) write(scrubbed, path, field);
  }
  for (const path of SDK_IDS) {
    const id = read(event, path);
    if (typeof id === "string" && SDK_ID.test(id)) write(scrubbed, path, id);
  }
  if (event.request) {
    const { method, url } = event.request;
    scrubbed.request = { ...(method && { method }), ...(url && { url: scrubText(url) }) };
  }
  return scrubbed;
}

/** Shared privacy boundary for server logs and error reports. */
export function scrubDiagnostic(value: unknown): unknown {
  return scrubValue(value, 0);
}
