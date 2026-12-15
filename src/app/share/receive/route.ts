import { instagramShare } from "@/lib/instagram-share";
import { withQuery } from "@/lib/filter-params";

async function readForm(request: Request) {
  const type = request.headers.get("content-type")?.split(";")[0];
  if (type !== "application/x-www-form-urlencoded" || !request.body) return null;
  // A proxy can omit Content-Length. Bound the bytes actually received.
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let bytes = 0;
  let body = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) return new URLSearchParams(body + decoder.decode());
    bytes += value.byteLength;
    if (bytes > 64 * 1024) {
      await reader.cancel();
      return null;
    }
    body += decoder.decode(value, { stream: true });
  }
}

// This public handoff never writes. Redirect to a GET so refresh won't repost,
// and don't carry the original caption or tracking parameters through sign-in.
export async function POST(request: Request) {
  const fields = await readForm(request);
  const share = fields && instagramShare({
    title: fields.get("title") ?? "",
    text: fields.get("text") ?? "",
    url: fields.get("url") ?? "",
  });
  return new Response(null, {
    status: 303,
    headers: { Location: withQuery("/share", share ?? { invalid: "1" }), "Cache-Control": "no-store" },
  });
}
