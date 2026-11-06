import { type NextRequest, NextResponse } from "next/server";
import { analyticsResponse } from "./lib/analytics-proxy";

// Proxy redirects retain next.config.ts response headers, unlike config redirects
// in the installed Next version. Preserve the default canonical URL and query.
export function proxy(request: NextRequest) {
  // NextURL retains a trailing-slash formatting flag even after pathname changes.
  const url = new URL(request.url);
  if (url.pathname !== "/" && url.pathname.endsWith("/")) {
    url.pathname = url.pathname.slice(0, -1);
    return NextResponse.redirect(url, 308);
  }
  return analyticsResponse(request);
}

export const config = { matcher: ["/:path+/", "/((?!api/|_next/|.*\\.[^/]+$).*)"] };
