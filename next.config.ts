import { withSentryConfig } from "@sentry/nextjs/config";
import type { NextConfig } from "next";
import { TILE_URL } from "./src/lib/map-tiles";
import { NOINDEX_HEADER, noindexSources } from "./src/lib/crawling";

// Only tile origins belong in CSP.
const tileOrigin = new URL(TILE_URL).origin;
const mapSources = `${tileOrigin} https://static.neshan.org https://api.neshan.org`;
// Observation phase: browser diagnostics only, no report collector yet. Next's
// inline hydration scripts and MapLibre's inline styles still need unsafe-inline.
// Direct MapLibre v6 uses our same-origin worker; Neshan's bundled v6 uses blob
// workers. RTL text is shaped natively, without a separate RTL plugin.
const reportOnlyCsp = [
  "default-src 'self'",
  `script-src 'self' blob: 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${mapSources}`,
  "font-src 'self'",
  `connect-src 'self' blob: ${mapSources}`,
  "worker-src 'self' blob:",
  "child-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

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
  // This Next version discards configured headers on config redirects. Let
  // src/proxy.ts preserve the same slash canonicalization with those headers.
  skipTrailingSlashRedirect: true,
  async headers() {
    return [
      // Invite tokens must never reach a search index, even from a crawler that ignores the page's own tags.
      {
        source: "/join/:token",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
      {
        source: "/:path*",
        headers: [
          // Limit HSTS to this host; subdomains and preload need a separate rollout.
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Report-only frame-ancestors does not enforce framing protection.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Content-Security-Policy-Report-Only", value: reportOnlyCsp },
        ],
      },
      {
        // Keep the worker's enforced CSP and immediate-update cache policy.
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
      // Keep CSS Modules on the native loader so Turbopack exports scoped class names.
      "globals.css": {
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
