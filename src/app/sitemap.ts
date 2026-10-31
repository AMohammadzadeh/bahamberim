import type { MetadataRoute } from "next";
import { config } from "@/lib/config";

// APP_URL is only set when the server runs, not when the image is built.
export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: new URL("/", config.appUrl).href }];
}
