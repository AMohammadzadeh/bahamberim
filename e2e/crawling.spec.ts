import { expect, test } from "./fixtures";

test("robots.txt blocks private pages and points at the sitemap", async ({ request, baseURL }) => {
  const res = await request.get("/robots.txt");
  expect(res.ok()).toBe(true);
  const body = await res.text();
  for (const line of ["Allow: /", "Disallow: /l/", "Disallow: /lists", "Disallow: /inbox", "Disallow: /p/", "Disallow: /profile", "Disallow: /api/", "Disallow: /dev/", "Disallow: /unsubscribe"]) {
    expect(body.split("\n")).toContain(line);
  }
  expect(body).not.toContain("/join");
  expect(body).toContain(`Sitemap: ${baseURL}/sitemap.xml`);
});

test("sitemap lists the welcome page and nothing else", async ({ request, baseURL }) => {
  const res = await request.get("/sitemap.xml");
  expect(res.ok()).toBe(true);
  const locations = [...(await res.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
  expect(locations).toEqual([`${baseURL}/`]);
});

test("private pages say noindex, even when they only redirect; the welcome page does not", async ({ request }) => {
  for (const path of ["/join/not-a-real-token", "/join", "/inbox", "/lists", "/l/1", "/p/1", "/profile", "/signin", "/unsubscribe", "/api/health", "/dev/emails"]) {
    const res = await request.get(path, { maxRedirects: 0 });
    expect(res.headers()["x-robots-tag"], path).toBe("noindex, nofollow");
  }
  const welcome = await request.get("/", { maxRedirects: 0 });
  expect(welcome.status()).toBe(200);
  expect(welcome.headers()["x-robots-tag"]).toBeUndefined();
});
