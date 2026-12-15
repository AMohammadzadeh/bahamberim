import { PLACE_NAME_MAX } from "./place-name";

type SharedContent = { url?: string; text?: string; title?: string };

// Android can put the URL in EXTRA_TEXT, sometimes after a caption. Keep only the
// post path and a short, editable hint. No lookup of the link or its tracking data.
export function instagramShare({ url = "", text = "", title = "" }: SharedContent) {
  const content = [url, text, title].join("\n");
  const post = content.match(/(?:^|[\s(<«])https:\/\/(?:(?:www|m)\.)?instagram\.com\/((?:reels?|p|tv|share\/(?:reel|p))\/[\w-]{1,100})\/?(?=$|[\s?#)>،.,»])/i);
  if (!post) return null;
  const lines = [text, title].join("\n").replace(/https?:\/\/\S+/gi, "").split(/\r?\n/).map(line => line.trim());
  const hint = lines.find(line => line.includes("📍")) ?? lines.find(line =>
    /^(کافه|رستوران|پارک|باغ|موزه|هتل|سفره‌خانه|café|cafe|restaurant)\s/i.test(line));
  const name = hint?.replace(/^.*📍\s*/, "").split(/[|#،]/)[0].trim() ?? "";
  return { url: "https://www.instagram.com/" + post[1] + "/", name: name.length <= PLACE_NAME_MAX ? name : "" };
}
