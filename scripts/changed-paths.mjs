#!/usr/bin/env node

import { readFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";

const EXECUTABLE = [
  /^(?:src|e2e|scripts|drizzle|public)\//,
  /^(?:\.github|\.githooks|\.agents\/skills|\.claude\/skills)\//,
  /^(?:package(?:-lock)?\.json|[^/]+\.(?:config|conf)\.[^/]+|(?:ts|js|mjs|cjs|mts|cts)config\.[^/]+|eslint\.config\.[^/]+|next\.config\.[^/]+|playwright\.config\.[^/]+|vitest\.config\.[^/]+|Dockerfile|Caddyfile|liara\.json|docker-compose[^/]*|Makefile|Justfile|\.nvmrc|\.node-version|\.gitignore|\.npmrc)$/,
  /\.(?:ya?ml|jsonc?|toml|ini|conf|sh|bash|ps1|bat|cmd|mjs|cjs|mts|cts|tsx?|jsx?|css|scss|sql|prisma|snap)$/i,
  /(^|\/)(?:AGENTS\.md|CLAUDE\.md|CODEX\.md|SKILL\.md|GLOSSARY\.md|CODING_STANDARDS\.md)$/i,
];

export function classifyPaths(paths) {
  // Positive, deliberately narrow allowlist. New directories and automation inputs
  // require review before they can avoid application verification.
  const prose = /^(?:README\.md|DESIGN\.md|docs\/(?:[^/]+\.md|agents\/[^/]+\.md|adr\/[^/]+\.md|research\/[^/]+\.md))$/;
  return paths.length > 0 && paths.every((path) => prose.test(path) && !EXECUTABLE.some((rule) => rule.test(path))) ? "docs" : "full";
}

export function changedPaths(base, head, cwd = process.cwd()) {
  const raw = execFileSync("git", ["diff", "--name-status", "-z", "--find-renames", `${base}...${head}`], { cwd });
  const fields = raw.toString("utf8").split("\0");
  const paths = [];
  for (let i = 0; i < fields.length;) {
    const status = fields[i++];
    if (!status) continue;
    paths.push(fields[i++]);
    if (status.startsWith("R") || status.startsWith("C")) paths.push(fields[i++]);
  }
  return paths.filter(Boolean);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [mode, ...args] = process.argv.slice(2);
  if (mode === "classify") {
    const paths = args.length ? args : readFileSync(0, "utf8").split(/\r?\n/).filter(Boolean);
    console.log(classifyPaths(paths));
  } else if (mode === "diff") {
    const [base, head] = args;
    if (!base || !head) throw new Error("Usage: changed-paths.mjs diff <base> <head>");
    try {
      console.log(classifyPaths(changedPaths(base, head)));
    } catch {
      console.error("Cannot establish changed paths; running full verification.");
      console.log("full");
    }
  } else {
    throw new Error("Usage: changed-paths.mjs classify [paths...] | diff <base> <head>");
  }
}
