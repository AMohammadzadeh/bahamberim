// The lockfile is the single source of truth for the browser image version.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export function browserContainer(kind, lock) {
  if (kind === "docs") return null;
  const version = lock.packages?.["node_modules/playwright-core"]?.version;
  if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
    throw new Error("A locked stable playwright-core version is required for the CI browser image");
  }
  return { image: `mcr.microsoft.com/playwright:v${version}-noble`, options: "--ipc=host" };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const kind = process.argv[2];
  const lock = kind === "docs" ? {} : JSON.parse(readFileSync("package-lock.json", "utf8"));
  console.log(JSON.stringify(browserContainer(kind, lock)));
}
