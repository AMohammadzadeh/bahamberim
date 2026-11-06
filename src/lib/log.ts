import { scrubDiagnostic } from "./scrub-event";

export interface LogContext {
  requestId: string;
  route: string;
}

/** All levels go to stdout. The envelope is ours; caller fields cannot replace it. */
export function createLogger(context?: LogContext) {
  function write(level: "info" | "warn" | "error", message: string, fields?: Record<string, unknown>) {
    try {
      console.log(JSON.stringify({
        level,
        time: new Date().toISOString(),
        requestId: context?.requestId ?? null,
        route: context?.route ?? null,
        message: scrubDiagnostic(message),
        ...(fields && { fields: scrubDiagnostic(fields) }),
      }));
    } catch {
      // A broken serializer, getter or stdout must never break the operation being logged.
    }
  }
  return {
    info: (message: string, fields?: Record<string, unknown>) => write("info", message, fields),
    warn: (message: string, fields?: Record<string, unknown>) => write("warn", message, fields),
    error: (message: string, fields?: Record<string, unknown>) => write("error", message, fields),
  };
}
