/**
 * What search engines may see. Only the welcome page is public; a new folder in src/app
 * fails crawling.test.ts until it is given a place here.
 *
 * A page blocked in robots.txt is never fetched, so a crawler cannot see its noindex and may still
 * list the bare address if someone links to it. Both lists therefore send noindex, and the choice between them is:
 */

/**
 * Not fetched at all. Written as path prefixes, so "/l/" and "/p/" keep their slash: "/p" would also block "/privacy".
 * /unsubscribe is here because opening its link turns an email off.
 */
export const DISALLOWED_ROUTES = [
  "/api/",
  "/dev/",
  "/inbox",
  "/l/",
  "/lists",
  "/onboarding/",
  "/p/",
  "/profile",
  "/share",
  "/signin",
  "/unsubscribe",
];

/** Fetched but kept out of results: invite tokens must not be listed; policy pages are reached through the app. */
export const CRAWLABLE_NOINDEX_ROUTES = ["/join", "/privacy", "/terms"];

/** nofollow too: the sign-in button on an invite page carries the token in its address. */
export const NOINDEX_HEADER = "noindex, nofollow";

/** The same routes as next.config header sources. "/x/:path*" also matches "/x" itself. */
export function noindexSources() {
  return [...DISALLOWED_ROUTES, ...CRAWLABLE_NOINDEX_ROUTES].map((route) => `${route.replace(/\/$/, "")}/:path*`);
}
