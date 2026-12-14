import sharp from "sharp";
import { Parser } from "htmlparser2";

const origin = "https://www.instagram.com/";
const shortcode = (url: string) => /^https:\/\/www\.instagram\.com\/(?:p|reel)\/([\w-]{1,64})\/$/.exec(url)?.[1];
function allowedImage(value: string) {
  try {
    const u = new URL(value);
    return (
      u.protocol === "https:" &&
      !u.port &&
      !u.username &&
      !u.password &&
      /^(?:[a-z0-9-]+\.)+(?:cdninstagram\.com|fbcdn\.net)$/.test(u.hostname)
    );
  } catch {
    return false;
  }
}

async function download(url: string, fetcher: typeof fetch, image = false) {
  const response = await fetcher(url, {
    redirect: "error",
    cache: "no-store",
    credentials: "omit",
    headers: { "Accept-Language": "en-US,en;q=0.9" },
    signal: AbortSignal.timeout(6000),
  });
  const type = response.headers.get("content-type")?.split(";")[0].toLowerCase();
  const limit = image ? 4_000_000 : 1_500_000;
  if (
    !response.ok ||
    !response.body ||
    Number(response.headers.get("content-length")) > limit ||
    (image ? !["image/jpeg", "image/webp", "image/png"].includes(type ?? "") : type !== "text/html")
  ) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body.getReader(),
    chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  return { bytes: Buffer.concat(chunks), type };
}

export async function readCover(url: string, fetcher = fetch) {
  if (!allowedImage(url)) return null;
  const data = await download(url, fetcher, true).catch(() => null);
  if (!data) return null;
  const b = data.bytes;
  if (data.type === "image/jpeg" && b[0] === 255 && b[1] === 216 && b[2] === 255) return data;
  if (data.type === "image/webp" && b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP")
    return data;
  if (data.type === "image/png" && b.toString("hex", 0, 8) === "89504e470d0a1a0a") return data;
  return null;
}

async function metadata(url: string, fetcher: typeof fetch) {
  const data = await download(url, fetcher).catch(() => null);
  const tags = new Map<string, string>();
  if (data) {
    const parser = new Parser({
      onopentag(name, attrs) {
        if (name === "meta" && attrs.property?.startsWith("og:") && attrs.content) {
          tags.set(attrs.property, attrs.content.replace(/[\u200e\u200f\u2066-\u2069]/g, "").trim());
        }
      },
    });
    parser.end(data.bytes.toString("utf8").split(/<\/head>/i, 1)[0]);
  }
  return (key: string) => tags.get("og:" + key) ?? "";
}

const quoted = (value: string) => value.match(/:\s*"([\s\S]*)"\s*\.?$/)?.[1] ?? "";

// The post author is identified by the public metadata prefix, never by
// handles mentioned inside a caption or by the person sending the DM.
export async function publicPost(url: string, fetcher = fetch) {
  const id = shortcode(url);
  if (!id) return null;
  const post = await metadata(url, fetcher);
  const canonical = /^https:\/\/(?:www\.)?instagram\.com\/(?:[\w.]+\/)?(?:p|reel)\/([\w-]+)\/?(?:\?.*)?$/.exec(
    post("url"),
  );
  if (canonical?.[1] !== id) return null;
  const title = post("title"),
    desc = post("description");
  const caption = quoted(desc) || quoted(title);
  let page = title.match(/^(.{1,160}?) on Instagram:/i)?.[1] ?? "";
  if (page.startsWith("@")) page = "";
  const author = desc.match(/^[\d.,KM\s]+likes?, [\d.,KM\s]+comments? - ([a-z0-9_][a-z0-9_.]{0,29}) on /i)?.[1];
  let bio = "";
  if (author) {
    const profile = await metadata(origin + author + "/", fetcher);
    const display = profile("title").match(/^(.{1,160}?) \(@([\w.]+)\)/);
    if (display?.[2].toLowerCase() === author.toLowerCase()) {
      page = display[1];
      bio = quoted(profile("description"));
    }
  }
  const image = post("image");
  return { page, bio, caption, author, image: allowedImage(image) ? image : "" };
}

export async function instagramPreview(url: string) {
  const post = await publicPost(url);
  if (!post) return null;
  const data = post.image ? await readCover(post.image) : null;
  const bytes = data
    ? await sharp(data.bytes, { limitInputPixels: 16_000_000 })
        .rotate()
        .resize(144, 144, { fit: "cover" })
        .webp({ quality: 76 })
        .toBuffer()
        .catch(() => null)
    : null;
  const cover = bytes && bytes.length <= 24000 ? "data:image/webp;base64," + bytes.toString("base64") : null;
  return { author: post.author, page: post.page, caption: post.caption, bio: post.bio, cover };
}
