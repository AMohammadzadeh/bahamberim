import { instagramShare } from "@/lib/instagram-share";
import { withQuery } from "@/lib/filter-params";

// This public handoff never writes. Redirect to a GET so refresh won't repost,
// and don't carry the original caption or tracking parameters through sign-in.
export async function POST(request: Request) {
  const size = Number(request.headers.get("content-length") ?? Infinity);
  const type = request.headers.get("content-type")?.split(";")[0];
  const fields = type === "application/x-www-form-urlencoded" && size <= 64 * 1024
    ? new URLSearchParams(await request.text())
    : new URLSearchParams();
  const share = instagramShare({
    title: fields.get("title") ?? "",
    text: fields.get("text") ?? "",
    url: fields.get("url") ?? "",
  });
  return new Response(null, {
    status: 303,
    headers: { Location: withQuery("/share", share ?? { invalid: "1" }), "Cache-Control": "no-store" },
  });
}
