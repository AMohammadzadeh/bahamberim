import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["e2e/**/*.spec.ts"],
    rules: {
      "no-restricted-imports": ["error", {
        paths: [{
          name: "@playwright/test",
          importNames: ["test"],
          message: "Import test from ./fixtures to isolate each test's network quota.",
        }],
      }],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Generated or copied files that are not ours to lint:
    ".next-*/**",
    "public/maplibre/**",
    "playwright-report/**",
    "test-results/**",
    // git-ignored scratch space agents use for probes and fixtures; not ours to lint
    "tmp/**",
  ]),
]);

export default eslintConfig;
