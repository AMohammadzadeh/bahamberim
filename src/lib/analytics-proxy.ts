import { type NextRequest, NextResponse } from "next/server";
import { ACQUISITION_COOKIE, ACQUISITION_SECONDS, VISITOR_COOKIE, VISITOR_SECONDS, captureAcquisition, isAnalyticsRequest, isTagged, sameCampaign, parseAcquisitionSession, parseVisitorId } from "./acquisition";
import { config } from "./config";

export function analyticsResponse(request: NextRequest, requestHeaders: Headers): NextResponse {
  if (!config.productEvents || request.method !== "GET" || !isAnalyticsRequest(request.headers)) {
    return NextResponse.next({ request: { headers: requestHeaders } });
  }
  const visitor = parseVisitorId(request.cookies.get(VISITOR_COOKIE)?.value);
  const visitorId = visitor ?? crypto.randomUUID();
  const previous = parseAcquisitionSession(request.cookies.get(ACQUISITION_COOKIE)?.value);
  const acquisition = captureAcquisition({ url: new URL(request.url), referrer: request.headers.get("referer"), appUrl: config.appUrl });
  const now = Date.now();
  const freshCampaign = isTagged(acquisition) && (!previous || !sameCampaign(acquisition, previous.acquisition));
  const continueSession = visitor && previous && previous.startedAt <= now && now - previous.startedAt < ACQUISITION_SECONDS * 1000 && !freshCampaign;
  const session = continueSession ? previous : { id: crypto.randomUUID(), startedAt: now, acquisition };
  const value = JSON.stringify(session);
  // Forward to the very first render too; response cookies only reach the next request.
  request.cookies.set(VISITOR_COOKIE, visitorId);
  request.cookies.set(ACQUISITION_COOKIE, value);
  requestHeaders.set("cookie", request.cookies.toString());
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  const cookieOptions = { httpOnly: true, sameSite: "lax", secure: config.appUrl.startsWith("https://"), path: "/" } as const;
  if (!visitor) response.cookies.set(VISITOR_COOKIE, visitorId, { ...cookieOptions, maxAge: VISITOR_SECONDS });
  if (!continueSession) response.cookies.set(ACQUISITION_COOKIE, value, { ...cookieOptions, maxAge: ACQUISITION_SECONDS });
  return response;
}
