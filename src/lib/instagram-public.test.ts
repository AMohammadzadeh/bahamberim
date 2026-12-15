import { expect, it, vi } from "vitest";
import { publicPost } from "./instagram-public";

const link = "https://www.instagram.com/reel/ABC/";
const token = "trial-token";
const root = "https://boxapi.ir/api/";
const quota = () =>
  Response.json({
    request_limit: 10,
    request_left: 3,
    request_used: 7,
    plan_expiration: "2026-12-25 13:16:43",
    server_time: "2026-12-15 12:00:00",
  });
const payload = (body: unknown) => Response.json({ status: "done", response: { status_code: 200, body } });
const owner = { username: "orchard.cafe", full_name: "چنار", is_private: false };
const post = {
  code: "ABC",
  user: owner,
  caption: { text: "امشب" },
  location: { name: "محله", lat: 35.76, lng: 51.38 },
  image_versions2: { candidates: [{ url: "https://scontent.cdninstagram.com/private.jpg" }] },
};

it("queries BoxAPI only with a shortcode and the verified public publisher, ignoring media URLs", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(quota())
    .mockResolvedValueOnce(payload({ items: [post] }))
    .mockResolvedValueOnce(quota())
    .mockResolvedValueOnce(payload({ data: { user: { ...owner, biography: "کافه" } } }));
  expect(await publicPost(link, token, fetcher)).toEqual({
    page: "چنار",
    bio: "کافه",
    caption: "امشب",
    author: "orchard.cafe",
    location: { lat: 35.76, lng: 51.38 },
  });
  expect(fetcher.mock.calls.map(([url, opts]) => [url, opts.body])).toEqual([
    [root + "my", undefined],
    [root + "instagram/media/get_info_by_shortcode", JSON.stringify({ shortcode: "ABC" })],
    [root + "my", undefined],
    [root + "instagram/user/get_info_by_username", JSON.stringify({ username: owner.username })],
  ]);
  for (const [, opts] of fetcher.mock.calls) {
    expect(opts).toMatchObject({ redirect: "error", cache: "no-store", credentials: "omit" });
    expect(new Headers(opts.headers).get("Authorization")).toBe("Bearer " + token);
  }
});

it("leaves the publisher lookup out when the trial has only one request left", async () => {
  const account = await quota().json();
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ...account, request_left: 1, request_used: 9 }))
    .mockResolvedValueOnce(payload({ items: [post] }));
  expect(await publicPost(link, token, fetcher)).toMatchObject({ page: "چنار", caption: "امشب", bio: "" });
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it("rejects exhausted, expired, unknown and non-trial allowances before sending a shortcode", async () => {
  const ok = await quota().json();
  for (const change of [
    { request_left: 0, request_used: 10 },
    { plan_expiration: ok.server_time },
    { request_limit: 2000, request_left: 1993 },
    { request_used: -1 },
    { request_left: null },
    { server_time: "" },
    { server_time: "0000-00-00 00:00:00" },
    { plan_expiration: "2026-02-31 16:00:00" },
    { plan_expiration: "2026-99-99 99:99:99" },
  ]) {
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ ...ok, ...change }));
    expect(await publicPost(link, token, fetcher)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(1);
  }
  const fetcher = vi.fn();
  expect(await publicPost("https://example.test/reel/ABC/", token, fetcher)).toBeNull();
  expect(await publicPost(link + "?tracking", token, fetcher)).toBeNull();
  expect(await publicPost(link, "", fetcher)).toBeNull();
  expect(fetcher).not.toHaveBeenCalled();
});

it("rejects mismatched and private media, errors, and oversized replies before looking up a user", async () => {
  for (const response of [
    payload({ items: [{ ...post, code: "OTHER" }] }),
    payload({ items: [{ ...post, user: { ...owner, is_private: true } }] }),
    payload({ items: [{ ...post, user: { username: "other" } }] }),
    payload({ items: [post, post] }),
    new Response("denied", { status: 403 }),
    new Response("{", { headers: { "content-type": "application/json" } }),
    Response.json({ message: "x".repeat(2_000_000) }),
  ]) {
    const fetcher = vi.fn().mockResolvedValueOnce(quota()).mockResolvedValueOnce(response);
    expect(await publicPost(link, token, fetcher)).toBeNull();
    expect(fetcher).toHaveBeenCalledTimes(2);
  }
});

it("keeps the verified post when profile access fails or returns a different or private publisher", async () => {
  for (const user of [
    { ...owner, username: "other" },
    { ...owner, is_private: true },
  ]) {
    const fetcher = vi
      .fn()
      .mockResolvedValueOnce(quota())
      .mockResolvedValueOnce(payload({ items: [{ ...post, location: { lat: 102, lng: 20 } }] }))
      .mockResolvedValueOnce(quota())
      .mockResolvedValueOnce(payload({ data: { user: { ...user, biography: "untrusted" } } }));
    expect(await publicPost(link, token, fetcher)).toMatchObject({ page: "چنار", bio: "", location: null });
  }
  const offline = vi
    .fn()
    .mockResolvedValueOnce(quota())
    .mockResolvedValueOnce(payload({ items: [post] }))
    .mockRejectedValueOnce(new Error("timeout"));
  expect(await publicPost(link, token, offline)).toMatchObject({ caption: "امشب", bio: "" });
});

it("skips a publisher lookup if eligibility changes and keeps diagnostics free of post data", async () => {
  const active = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce(false);
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(quota())
    .mockResolvedValueOnce(payload({ items: [post] }))
    .mockResolvedValueOnce(quota());
  await publicPost(link, token, fetcher, active);
  expect(fetcher).toHaveBeenCalledTimes(3);
  const log = vi.spyOn(console, "log").mockImplementation(() => {});
  try {
    const malformed = vi
      .fn()
      .mockResolvedValueOnce(quota())
      .mockResolvedValueOnce(payload({ unexpected: token }));
    expect(await publicPost(link, token, malformed)).toBeNull();
    const messages = JSON.stringify(log.mock.calls);
    expect(messages).toContain("BoxAPI");
    expect(messages).not.toMatch(/trial-token|orchard|ABC|unexpected/);
  } finally {
    log.mockRestore();
  }
});
