import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { classifyPaths, changedPaths } from './changed-paths.mjs';

test('proven prose only; unknown, executable and mixed paths fail closed', () => {
  assert.equal(classifyPaths(['README.md', 'docs/guide.md', 'docs/agents/issue-tracker.md']), 'docs');
  for (const path of ['src/app/page.tsx', 'scripts/run.mjs', 'e2e/home.spec.ts', 'package-lock.json', '.github/workflows/ci.yml', '.githooks/pre-push', '.agents/skills/verify-bahamberim/SKILL.md', 'next.config.ts', 'unknown', 'new.md', 'docs/examples/run', 'docs/diagram.svg']) {
    assert.equal(classifyPaths([path]), 'full', path);
    assert.equal(classifyPaths(['README.md', path]), 'full', path);
  }
  assert.equal(classifyPaths([]), 'full');
});

test('real git rename/deletion includes both sides and missing bases fall back', () => {
  const dir = mkdtempSync(join(tmpdir(), 'paths-'));
  const git = (...args) => execFileSync('git', args, {cwd: dir, encoding: 'utf8'}).trim();
  try {
    git('init', '-q'); git('config', 'user.email', 'fixture@example.invalid'); git('config', 'user.name', 'Fixture');
    writeFileSync(join(dir, 'README.md'), '# Example\n');
    git('add', '.'); git('commit', '-qm', 'base');
    const base = git('rev-parse', 'HEAD');
    renameSync(join(dir, 'README.md'), join(dir, 'unknown'));
    git('add', '-A'); git('commit', '-qm', 'rename');
    assert.deepEqual(new Set(changedPaths(base, 'HEAD', dir)), new Set(['README.md', 'unknown']));
    assert.equal(classifyPaths(changedPaths(base, 'HEAD', dir)), 'full');
    git('rm', 'unknown'); git('commit', '-qm', 'delete');
    assert.deepEqual(changedPaths('HEAD~1', 'HEAD', dir), ['unknown']);
    const cli = resolve('scripts/changed-paths.mjs');
    assert.equal(execFileSync('node', [cli, 'diff', 'missing-base', 'HEAD'], {cwd: dir, encoding:'utf8', stdio:['ignore','pipe','pipe']}).trim(), 'full');
  } finally { rmSync(dir, {recursive:true, force:true}); }
});
