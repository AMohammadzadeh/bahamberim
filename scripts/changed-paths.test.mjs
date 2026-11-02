import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { classifyPaths, changedPaths } from './changed-paths.mjs';

// Hooks export Git repository selectors; fixtures must discover their own .git.
for (const key of Object.keys(process.env)) if (key.startsWith('GIT_')) delete process.env[key];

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
  const env = {...process.env, GIT_DIR:join(dir,'.git'), GIT_WORK_TREE:dir, GIT_INDEX_FILE:join(dir,'.git','index'), GIT_COMMON_DIR:join(dir,'.git')};
  const git = (...args) => execFileSync('git', ['--git-dir',join(dir,'.git'),'--work-tree',dir,...args], {cwd: dir, env, encoding: 'utf8'}).trim();
  try {
    git('init', '-q'); git('config', 'user.email', 'fixture@example.invalid'); git('config', 'user.name', 'Fixture');
    assert.equal(git('rev-parse','--absolute-git-dir').replaceAll('\\','/'), join(dir,'.git').replaceAll('\\','/'));
    writeFileSync(join(dir, 'README.md'), '# Example\n');
    git('add', '.'); git('commit', '-qm', 'base');
    const base = git('rev-parse', 'HEAD');
    writeFileSync(join(dir, 'runtime.js'), 'export default 1;\n');
    git('add', '.'); git('commit', '-qm', 'stack executable change');
    const stacked = git('rev-parse', 'HEAD');
    writeFileSync(join(dir, 'README.md'), '# Stacked prose\n');
    git('add', '.'); git('commit', '-qm', 'docs atop stack');
    assert.equal(classifyPaths(changedPaths(stacked, 'HEAD', dir)), 'docs');
    assert.equal(classifyPaths(changedPaths(base, 'HEAD', dir)), 'full');
    const beforeRename = git('rev-parse', 'HEAD');
    renameSync(join(dir, 'README.md'), join(dir, 'unknown'));
    git('add', '-A'); git('commit', '-qm', 'rename');
    assert.deepEqual(new Set(changedPaths(beforeRename, 'HEAD', dir)), new Set(['README.md', 'unknown']));
    assert.equal(classifyPaths(changedPaths(base, 'HEAD', dir)), 'full');
    git('rm', 'unknown'); git('commit', '-qm', 'delete');
    assert.deepEqual(changedPaths('HEAD~1', 'HEAD', dir), ['unknown']);
    const cli = resolve('scripts/changed-paths.mjs');
    assert.equal(execFileSync('node', [cli, 'diff', 'missing-base', 'HEAD'], {cwd: dir, encoding:'utf8', stdio:['ignore','pipe','pipe']}).trim(), 'full');
  } finally { rmSync(dir, {recursive:true, force:true}); }
});
