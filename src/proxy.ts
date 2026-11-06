import { type NextRequest, NextResponse } from "next/server";
import { analyticsResponse } from "./lib/analytics-proxy";
import { createLogContext } from "@/lib/log-context";
import { createLogger } from "@/lib/log";

// Proxy redirects retain next.config.ts response headers, unlike config redirects
// in the installed Next version. Preserve the default canonical URL and query.
export function proxy(request: NextRequest) {
  // NextURL retains a trailing-slash formatting flag even after pathname changes.
  const url = new URL(request.url);
  const context = createLogContext(url.pathname);
  // Routine health probes stay quiet; failures are logged in the handler with this context.
  if (context.route !== "/api/health") createLogger(context).info("request received", { method: request.method });
  let response: NextResponse;
  if (url.pathname !== "/" && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.slice(0, -1);
    response = NextResponse.redirect(url, 308);
  } else {
    const headers = new Headers(request.headers);
    // Always replace client values; a user cannot choose another request's identity or log route.
    headers.set("x-request-id", context.requestId);
    headers.set("x-log-route", context.route);
    // API/internal requests need correlation, but do not start acquisition sessions.
    response = url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/")
      ? NextResponse.next({ request: { headers } })
      : analyticsResponse(request, headers);
  }
  response.headers.set("x-request-id", context.requestId);
  return response;
}

// Static assets need neither request correlation nor one log line per fetched chunk.
// Keep all trailing-slash paths covered for the existing canonical redirects.
export const config = { matcher: ["/((?!_next/static|_next/image|.*\\.[^/]+$).*)", "/:path+/"] };
