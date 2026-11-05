#!/usr/bin/env node
// Offline checks of tracked Markdown and its local links; no network/dependencies.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, resolve, relative, isAbsolute } from "node:path";

const root = resolve(process.env.DOCS_CHECK_ROOT ?? process.cwd());
const ref = process.argv[2] === "--ref" ? process.argv[3] : undefined;
if (process.argv.length > 2 && (!ref || process.argv.length !== 4)) throw Error("Usage: check-docs.mjs [--ref <commit>]");
const commit = ref ? execFileSync("git", ["rev-parse", "--verify", `${ref}^{commit}`], { cwd: root, encoding: "utf8" }).trim() : undefined;
const tracked = new Set(execFileSync("git", commit ? ["ls-tree", "-r", "--name-only", "-z", commit] : ["ls-files", "-z"], { cwd: root }).toString().split("\0").filter(Boolean));
const read = file => commit ? execFileSync("git", ["show", `${commit}:${file}`], { cwd: root, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }) : readFileSync(resolve(root, file), "utf8");
const files = [...tracked].filter((file) => /\.md$/i.test(file));
const errors = [];
const withoutFences = (text) => text.replace(/^ {0,3}(`{3,}|~{3,})[^\n]*\n[\s\S]*?^ {0,3}\1\s*$/gm, "");
const prose = (text) => withoutFences(text).replace(/`+[^`\n]*`+/g, "");
function slugs(text) {
  const used = new Map();
  return new Set([...withoutFences(text).matchAll(/^#{1,6} +(.+?)\s*#*$/gm)].map(([, heading]) => {
    const slug = heading.toLowerCase().replace(/<[^>]*>/g, "").replace(/[^\p{L}\p{N}\s_-]/gu, "").trim().replace(/\s/g, "-");
    const count = used.get(slug) ?? 0;
    used.set(slug, count + 1);
    return count ? `${slug}-${count}` : slug;
  }));
}
for (const file of files) {
  let text;
  try { text = read(file); }
  catch (error) {
    if (commit || error.code !== "ENOENT") errors.push(`${file}: cannot read documentation`);
    continue;
  } // A committed read failure is never treated as valid prose.
  if (!text.endsWith("\n")) errors.push(`${file}: missing final newline`);
  text.split(/\r?\n/).forEach((line, index) => {
    const whitespace = line.match(/[ \t]+$/)?.[0];
    if (whitespace && whitespace !== "  ") errors.push(`${file}:${index + 1}: trailing whitespace`);
  });
  const body = prose(text);
  const targets = [...body.matchAll(/!?\[[^\]\n]*\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+"[^"]*")?\s*\)|^ {0,3}\[[^\]\n]+\]:\s*(<[^>]+>|\S+)/gm)].map((m) => (m[1] ?? m[2]).replace(/^<|>$/g, ""));
  for (const target of targets) {
    // `url` is the literal citation placeholder in agent prompt templates.
    if ((target === "url" && file === ".agents/skills/why/references/synthesizer-prompt.md") || /^[a-z][a-z0-9+.-]*:|^\/\//i.test(target)) continue;
    try {
      const [pathname, fragment] = target.split("#", 2);
      const path = pathname ? resolve(dirname(resolve(root, file)), decodeURIComponent(pathname)) : resolve(root, file);
      const local = relative(root, path).replaceAll("\\", "/");
      if (local.startsWith("../") || isAbsolute(local)) throw new Error("link escapes repository");
      if (!tracked.has(local)) {
        if (!fragment && [...tracked].some((entry) => entry.startsWith(`${local.replace(/\/$/, "")}/`))) continue;
        throw new Error("broken local link");
      }
      if (fragment && /\.md$/i.test(local) && !slugs(read(local)).has(decodeURIComponent(fragment))) throw new Error("broken heading link");
    } catch (error) {
      errors.push(`${file}: ${error.message}: ${target}`);
    }
  }
}
if (errors.length) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else console.log(`Documentation validation passed (${files.length} tracked Markdown files).`);
