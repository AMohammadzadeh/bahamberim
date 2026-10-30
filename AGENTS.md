<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## UX writing

When writing or reviewing Persian user-facing copy, follow [docs/ux-writing.md](docs/ux-writing.md) for voice, vocabulary, state-specific patterns, and product-truth checks.

## Deployment

Before preparing, reviewing, deploying, or rolling back a release, or changing production configuration, read [.agents/skills/liara-deploy/SKILL.md](.agents/skills/liara-deploy/SKILL.md). It covers Liara deployment, preflight checks, shared-checkout coordination, database backups, HTTPS, and OTP verification. The dated live-state record is [docs/liara-deployment.md](docs/liara-deployment.md).
