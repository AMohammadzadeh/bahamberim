import type { MetadataRoute } from "next";
import { config } from "@/lib/config";
import { DISALLOWED_ROUTES } from "@/lib/crawling";

// APP_URL is only set when the server runs, not when the image is built.
export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: DISALLOWED_ROUTES },
    sitemap: new URL("/sitemap.xml", config.appUrl).href,
  };
}
