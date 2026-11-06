import { z } from "zod";

export const VISITOR_COOKIE = "bb_visitor";
export const ACQUISITION_COOKIE = "bb_acquisition";
export const VISITOR_SECONDS = 90 * 86_400;
export const ACQUISITION_SECONDS = 30 * 60;

// Labels, never arbitrary advertising payloads, search terms, URLs or click IDs.
const label = z.string().regex(/^[a-z][a-z0-9_-]{0,63}$/);
const hostname = z.string().max(253).regex(/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,63}$/);
const ROUTES = ["/", "/lists", "/lists/new", "/account", "/privacy", "/terms", "/signin", "/signin/password", "/signin/code", "/onboarding/name", "/join/:token", "/l/:listId", "/l/:listId/invite", "/l/:listId/settings", "/other"] as const;

export const acquisitionSchema = z.strictObject({
  source: label.nullable(),
  medium: label.nullable(),
  campaign: label.nullable(),
  referrerHost: hostname.nullable(),
  landingPath: z.enum(ROUTES),
});
export type Acquisition = z.infer<typeof acquisitionSchema>;
export const acquisitionSessionSchema = z.strictObject({
  id: z.uuid(),
  startedAt: z.number().int().nonnegative(),
  acquisition: acquisitionSchema,
});
export type AcquisitionSession = z.infer<typeof acquisitionSessionSchema>;

/** Keep cookie issuance and event recording on the same traffic policy. */
export function isAnalyticsRequest(headers: Headers): boolean {
  return !headers.has("next-router-prefetch") && headers.get("purpose") !== "prefetch" && !/bot|crawler|spider|preview|whatsapp|facebookexternalhit|discord|skype|linkedin|embedly|vkshare/i.test(headers.get("user-agent") ?? "");
}

function campaignLabel(value: string | null): string | null {
  const parsed = label.safeParse(value?.toLowerCase());
  return parsed.success ? parsed.data : null;
}

export function isTagged(acquisition: Acquisition): boolean {
  return acquisition.source !== null || acquisition.medium !== null || acquisition.campaign !== null;
}

export function sameCampaign(first: Acquisition, second: Acquisition): boolean {
  return first.source === second.source && first.medium === second.medium && first.campaign === second.campaign;
}

export function captureAcquisition({ url, referrer, appUrl }: { url: URL; referrer: string | null; appUrl: string }): Acquisition {
  let referrerHost: string | null = null;
  if (referrer) {
    try {
      const referring = new URL(referrer);
      const parsed = hostname.safeParse(referring.hostname);
      if (["https:", "http:"].includes(referring.protocol) && referring.origin !== new URL(appUrl).origin && parsed.success) {
        referrerHost = parsed.data;
      }
    } catch { /* malformed referrers have no attribution */ }
  }
  const path = url.pathname.replace(/\/$/, "") || "/";
  const route = path.replace(/^\/join\/[^/]+$/, "/join/:token").replace(/^\/l\/[^/]+(?=\/|$)/, "/l/:listId");
  const landing = z.enum(ROUTES).safeParse(route);
  return {
    source: campaignLabel(url.searchParams.get("utm_source")),
    medium: campaignLabel(url.searchParams.get("utm_medium")),
    campaign: campaignLabel(url.searchParams.get("utm_campaign")),
    referrerHost,
    landingPath: landing.success ? landing.data : "/other",
  };
}

export function parseAcquisitionSession(value: string | undefined): AcquisitionSession | null {
  if (!value || value.length > 2048) return null;
  try {
    const parsed = acquisitionSessionSchema.safeParse(JSON.parse(value));
    return parsed.success ? parsed.data : null;
  } catch { return null; }
}

export function parseVisitorId(value: string | undefined): string | null {
  const parsed = z.uuid().safeParse(value);
  return parsed.success ? parsed.data : null;
}
