import { z } from "zod";
import { logger } from "./logger";

const root = "https://boxapi.ir/api/";
const maxBytes = 2_000_000;
const publisher = z.object({
  username: z.string().regex(/^[a-z0-9_][a-z0-9_.]{0,29}$/i),
  is_private: z.literal(false),
  full_name: z.string().nullish(),
  biography: z.string().nullish(),
});
const media = z.object({
  code: z.string(),
  user: publisher,
  caption: z.object({ text: z.string() }).nullish(),
  location: z
    .object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    })
    .nullish()
    .catch(null),
});
const envelope = z.object({
  status: z.literal("done"),
  response: z.object({ status_code: z.literal(200), body: z.unknown() }),
});
const timestamp = z
  .string()
  .regex(/^[1-9]\d{3}-\d\d-\d\d \d\d:\d\d:\d\d$/)
  .refine((value) => {
    const iso = value.replace(" ", "T") + ".000Z";
    const parsed = new Date(iso);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString() === iso;
  });
const trial = z
  .object({
    request_limit: z.literal(10),
    request_left: z.number().int().positive().max(10),
    request_used: z.number().int().nonnegative(),
    server_time: timestamp,
    plan_expiration: timestamp,
  })
  .refine((p) => p.request_left + p.request_used === p.request_limit && p.server_time < p.plan_expiration);

async function request(fetcher: typeof fetch, token: string, path: string, body?: object): Promise<unknown> {
  const response = await fetcher(root + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: "Bearer " + token, "Content-Type": "application/json" },
    body: body && JSON.stringify(body),
    redirect: "error",
    cache: "no-store",
    credentials: "omit",
    signal: AbortSignal.timeout(12_000),
  });
  const limit = body ? maxBytes : 16_384;
  if (
    !response.ok ||
    !response.body ||
    Number(response.headers.get("content-length")) > limit ||
    !/^application\/json(?:;|$)/i.test(response.headers.get("content-type") ?? "")
  ) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

// A dedicated free trial token is required. Check the observed Data API
// quota shape before each metered request. Never follow returned URLs.
export async function publicPost(
  url: string,
  token: string,
  fetcher = fetch,
  active: () => Promise<boolean> = async () => true,
) {
  const shortcode = /^https:\/\/www\.instagram\.com\/(?:p|reel)\/([\w-]{1,64})\/$/.exec(url)?.[1];
  if (!shortcode || !token.trim()) return null;

  let allowance = 2;
  async function lookup(path: string, input: object) {
    if (!allowance) return null;
    let stage = "quota";
    try {
      const account = trial.safeParse(await request(fetcher, token, "my"));
      if (!account.success) {
        logger.warn("BoxAPI trial unavailable");
        return null;
      }
      if (!(await active())) return null;
      stage = path.includes("/media/") ? "media" : "profile";
      allowance = Math.min(allowance, account.data.request_left) - 1;
      const result = envelope.safeParse(await request(fetcher, token, path, input));
      if (!result.success) logger.warn("BoxAPI response unavailable", { stage });
      return result.success ? result.data.response.body : null;
    } catch {
      logger.warn("BoxAPI lookup failed", { stage });
      return null;
    }
  }

  const body = await lookup("instagram/media/get_info_by_shortcode", { shortcode });
  if (!body) return null;
  const result = z.object({ items: z.tuple([media]) }).safeParse(body);
  if (!result.success || result.data.items[0].code !== shortcode) {
    logger.warn("BoxAPI public media could not be verified");
    return null;
  }
  const [post] = result.data.items;
  const author = post.user.username;
  let page = post.user.full_name ?? "";
  let bio = post.user.biography ?? "";
  if (!bio) {
    const profileBody = await lookup("instagram/user/get_info_by_username", { username: author });
    const profile = z.object({ data: z.object({ user: publisher }) }).safeParse(profileBody);
    if (profile.success && profile.data.data.user.username.toLowerCase() === author.toLowerCase()) {
      const user = profile.data.data.user;
      page = user.full_name || page;
      bio = user.biography ?? "";
    } else if (profileBody) {
      logger.warn("BoxAPI public profile could not be verified");
    }
  }
  const location = post.location;
  return {
    author,
    page,
    bio,
    caption: post.caption?.text ?? "",
    location: location && (location.lat || location.lng) ? location : null,
  };
}
