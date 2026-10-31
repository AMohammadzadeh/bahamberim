import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { NOINDEX_HEADER, noindexSources } from "./src/lib/crawling";

const nextConfig: NextConfig = {
  // The end-to-end tests build into their own folder so they never clash with a running dev server.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  // The Docker image runs the self-contained server that this produces.
  output: process.env.NEXT_OUTPUT === "standalone" ? "standalone" : undefined,
  // Nearly every page here is per-user (session, lists, places), so the app uses the
  // classic request-time rendering model instead of Cache Components.
  cacheComponents: false,
  partialPrefetching: false,
  // Database drivers use native/WASM modules and must not be bundled.
  serverExternalPackages: ["@electric-sql/pglite", "pg"],
  // The service worker for phone notifications must never be cached, so a fixed version reaches phones at once.
  async headers() {
    return [
      // Invite tokens must never reach a search index, even from a crawler that ignores the page's own tags.
      {
        source: "/join/:token",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
      // A header rather than page metadata, so redirects to sign-in and API responses carry it too.
      ...noindexSources().map((source) => ({ source, headers: [{ key: "X-Robots-Tag", value: NOINDEX_HEADER }] })),
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

// Sends errors only: no usage data to Sentry, no source-map upload, and no list of routes in the browser code.
export default withSentryConfig(nextConfig, {
  telemetry: false,
  silent: true,
  sourcemaps: { disable: true },
  routeManifestInjection: false,
});
