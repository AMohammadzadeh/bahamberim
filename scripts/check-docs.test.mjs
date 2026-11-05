import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

for (const key of Object.keys(process.env)) if (key.startsWith('GIT_')) delete process.env[key];

test('tracked links, fragments, references, assets and formatting; deletion breaks inbound links', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-check-'));
  const env = {...process.env, GIT_DIR:join(dir,'.git'), GIT_WORK_TREE:dir, GIT_INDEX_FILE:join(dir,'.git','index'), GIT_COMMON_DIR:join(dir,'.git')};
  const git = (...args) => execFileSync('git',['--git-dir',join(dir,'.git'),'--work-tree',dir,...args],{cwd:dir,env,encoding:'utf8'});
  const check = (...args) => spawnSync('node', [resolve('scripts/check-docs.mjs'), ...args], {cwd:dir, env:{...env,DOCS_CHECK_ROOT:dir}, encoding:'utf8'});
  try {
    git('init','-q');
    assert.equal(git('rev-parse','--absolute-git-dir').trim().replaceAll('\\','/'),join(dir,'.git').replaceAll('\\','/'));
    writeFileSync(join(dir,'index.md'),'# Intro\n\n[Guide](guide.md#usage)\n[Asset][asset]\n\n[asset]: image.svg\n');
    writeFileSync(join(dir,'guide.md'),'# Usage\n');
    writeFileSync(join(dir,'image.svg'),'<svg/>');
    git('add','.');
    assert.equal(check().status,0);
    git('config', 'user.name', 'Fixture'); git('config', 'user.email', 'fixture@example.invalid');
    git('commit', '-qm', 'valid documentation');
    const good = git('rev-parse', 'HEAD').trim();
    writeFileSync(join(dir,'index.md'), '[Broken](absent.md)\n');
    git('add', '.'); git('commit', '-qm', 'invalid pushed documentation');
    const bad = git('rev-parse', 'HEAD').trim();
    writeFileSync(join(dir,'index.md'), '# Clean working copy\n');
    assert.equal(check().status, 0);
    assert.equal(check('--ref', bad).status, 1);
    assert.equal(check('--ref', good).status, 0);
    writeFileSync(join(dir,'image.png'), Buffer.alloc(1200000));
    writeFileSync(join(dir,'index.md'), '[Image](image.png)\n');
    git('add', '.'); git('commit', '-qm', 'large linked binary');
    assert.equal(check('--ref', 'HEAD').status, 0);
    writeFileSync(join(dir,'index.md'), '# Large\n' + 'text '.repeat(250000) + '\n[Broken](missing.md)\n');
    git('add', '.'); git('commit', '-qm', 'large invalid markdown');
    assert.equal(check('--ref', 'HEAD').status, 1);
    for (const text of ['[Missing](gone.md)\n','[Bad](url)\n','[Bad](guide.md#missing)\n','[Bad][ref]\n\n[ref]: absent.md\n','# Intro \n','# Intro','[Bad](#%ZZ)\n']) {
      writeFileSync(join(dir,'index.md'),text);
      assert.equal(check().status,1,text);
    }
    writeFileSync(join(dir,'index.md'),'[Guide](guide.md#usage)\n');
    unlinkSync(join(dir,'guide.md'));
    assert.equal(check().status,1);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
