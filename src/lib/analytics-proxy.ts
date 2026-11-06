import { type NextRequest, NextResponse } from "next/server";
import { ACQUISITION_COOKIE, ACQUISITION_SECONDS, VISITOR_COOKIE, VISITOR_SECONDS, captureAcquisition, parseAcquisitionSession, parseVisitorId } from "./acquisition";
import { config } from "./config";

export function analyticsResponse(request: NextRequest): NextResponse {
  if (!config.productEvents || request.method !== "GET" || request.nextUrl.pathname.startsWith("/_next/") || request.nextUrl.pathname.startsWith("/api/") || request.nextUrl.pathname.includes(".") || request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch" || /bot|crawler|spider|preview/i.test(request.headers.get("user-agent") ?? "")) {
    return NextResponse.next();
  }
  const visitor = parseVisitorId(request.cookies.get(VISITOR_COOKIE)?.value);
  const visitorId = visitor ?? crypto.randomUUID();
  const previous = parseAcquisitionSession(request.cookies.get(ACQUISITION_COOKIE)?.value);
  const acquisition = captureAcquisition(new URL(request.url), request.headers.get("referer"));
  const now = Date.now();
  const freshCampaign = acquisition.source !== null && (acquisition.source !== previous?.acquisition.source || acquisition.medium !== previous?.acquisition.medium || acquisition.campaign !== previous?.acquisition.campaign);
  const reuse = visitor && previous && previous.startedAt <= now && now - previous.startedAt < ACQUISITION_SECONDS * 1000 && !freshCampaign;
  const session = reuse ? previous : { id: crypto.randomUUID(), startedAt: now, acquisition };
  const value = JSON.stringify(session);
  // Forward to the very first render too; response cookies only reach the next request.
  request.cookies.set(VISITOR_COOKIE, visitorId);
  request.cookies.set(ACQUISITION_COOKIE, value);
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("cookie", request.cookies.toString());
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  const cookieOptions = { httpOnly: true, sameSite: "lax", secure: request.nextUrl.protocol === "https:", path: "/" } as const;
  if (!visitor) response.cookies.set(VISITOR_COOKIE, visitorId, { ...cookieOptions, maxAge: VISITOR_SECONDS });
  if (!reuse) response.cookies.set(ACQUISITION_COOKIE, value, { ...cookieOptions, maxAge: ACQUISITION_SECONDS });
  return response;
}
