import { expect, it, vi } from "vitest";
import { publicPost, readCover } from "./instagram-public";

it("uses only public metadata of the same Reel and its publisher, with a bounded CDN cover", async () => {
  const link = "https://www.instagram.com/reel/abc/";
  const cdn = "https://scontent.cdninstagram.com/abc.jpg?a=1&b=2";
  const page = (html: string) => new Response(html, { headers: { "content-type": "text/html" } });
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      page(
        `<meta property="og:url" content="${link}"><meta property="og:title" content="چنار on Instagram: &quot;امشب&quot;"><meta property="og:description" content="5 likes, 1 comments - chenar on November 1, 2026: &quot;امشب&quot;"><meta property="og:image" content="https://scontent.cdninstagram.com/abc.jpg?a=1&amp;b=2">`,
      ),
    )
    .mockResolvedValueOnce(
      page(
        `<meta property="og:title" content="چنار (@chenar) • Instagram photos and videos"><meta property="og:description" content="13 Followers, 2 Following, 2 Posts - چنار (@chenar) on Instagram: &quot;کافه&quot;">`,
      ),
    );
  expect(await publicPost(link, fetcher)).toMatchObject({
    page: "چنار",
    caption: "امشب",
    bio: "کافه",
    image: cdn,
  });
  expect(fetcher.mock.calls[1][0]).toBe("https://www.instagram.com/chenar/");
  expect(await publicPost("https://example.com/reel/abc/", fetcher)).toBeNull();
  expect(await readCover("https://cdninstagram.com.example.org/abc", fetcher)).toBeNull();
  expect(fetcher).toHaveBeenCalledTimes(2);
  fetcher.mockResolvedValueOnce(
    page(
      '<meta property="og:url" content="https://www.instagram.com/p/wrong/"><meta property="og:image" content="https://scontent.cdninstagram.com/wrong.jpg">',
    ),
  );
  expect(await publicPost(link, fetcher)).toBeNull();
});
it("rejects oversized or mislabeled covers and ignores an unrelated profile", async () => {
  const url = "https://www.instagram.com/reel/synthetic/";
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(
        '<meta property="og:url" content="' +
          url +
          '"><meta property="og:description" content="4 likes, 1 comments - author on Friday: &quot;Lunch&quot;">',
        { headers: { "content-type": "text/html" } },
      ),
    )
    .mockResolvedValueOnce(
      new Response(
        '<meta property="og:title" content="Others (@someone)"><meta property="og:description" content="bio: &quot;Cafe&quot;">',
        { headers: { "content-type": "text/html" } },
      ),
    );
  expect(await publicPost(url, fetcher)).toMatchObject({ caption: "Lunch", page: "", bio: "" });
  const cdn = "https://scontent.cdninstagram.com/post.jpg";
  fetcher
    .mockResolvedValueOnce(new Response("not a jpeg", { headers: { "content-type": "image/jpeg" } }))
    .mockResolvedValueOnce(
      new Response(new Uint8Array([255, 216, 255]), {
        headers: { "content-type": "image/jpeg", "content-length": "4500000" },
      }),
    );
  expect(await readCover(cdn, fetcher)).toBeNull();
  expect(await readCover(cdn, fetcher)).toBeNull();
  expect(
    fetcher.mock.calls.every(([, options]) => options.redirect === "error" && options.credentials === "omit"),
  ).toBe(true);
});
