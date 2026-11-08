import { createLogger } from "./log";
import { reportUnexpected } from "./report-unexpected";
import type { EmailKind } from "./core/mailer";

export type MailFailure = "timeout" | "connection" | "authentication" | "rejection" | "quota" | "configuration" | "unknown";
export function mailFailure(error: unknown): MailFailure {
  try {
    if (typeof error !== "object" || error === null || !("code" in error)) return "unknown";
    switch (error.code) {
      case "ETIMEDOUT": return "timeout";
      case "ECONNECTION": case "ECONNREFUSED": case "ECONNRESET": case "EDNS": case "ESOCKET": case "ETLS": return "connection";
      case "EAUTH": return "authentication";
      case "EENVELOPE": case "EMESSAGE": case "EPROTOCOL": return "rejection";
      default: return "unknown";
    }
  } catch { return "unknown"; }
}

/** Process-local, constant-space signal; no provider object ever crosses this boundary. */
export function createMailDiagnostics(now = Date.now) {
  let windowStart = now();
  let failures = 0;
  let reported = false;
  const log = createLogger();
  return (kind: EmailKind | "configuration", started: number, failure?: MailFailure) => {
    try {
      const time = now();
      const fields = { kind, outcome: failure ? "failed" : "smtp_accepted", elapsedMs: Math.max(0, Math.min(86_400_000, time - started)), category: failure ?? "none" };
      log.info("mail outcome", fields);
      if (time - windowStart >= 300_000) { windowStart = time; failures = 0; reported = false; }
      if (failure) failures++;
      if (failures >= 5 && !reported) {
        reported = true;
        reportUnexpected(new Error("Mail sustained failures: at least 5 failures within a process-local five-minute window"));
      }
    } catch { /* Observability must preserve mail behavior. */ }
  };
}
export const recordMailOutcome = createMailDiagnostics();
