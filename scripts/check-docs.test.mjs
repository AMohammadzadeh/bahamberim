import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

test('tracked links, fragments, references, assets and formatting; deletion breaks inbound links', () => {
  const dir = mkdtempSync(join(tmpdir(), 'docs-check-'));
  const check = () => spawnSync('node', [resolve('scripts/check-docs.mjs')], {cwd:dir, env:{...process.env,DOCS_CHECK_ROOT:dir}, encoding:'utf8'});
  try {
    execFileSync('git',['init','-q'],{cwd:dir});
    writeFileSync(join(dir,'index.md'),'# Intro\n\n[Guide](guide.md#usage)\n[Asset][asset]\n\n[asset]: image.svg\n');
    writeFileSync(join(dir,'guide.md'),'# Usage\n');
    writeFileSync(join(dir,'image.svg'),'<svg/>');
    execFileSync('git',['add','.'],{cwd:dir});
    assert.equal(check().status,0);
    for (const text of ['[Missing](gone.md)\n','[Bad](url)\n','[Bad](guide.md#missing)\n','[Bad][ref]\n\n[ref]: absent.md\n','# Intro \n','# Intro','[Bad](#%ZZ)\n']) {
      writeFileSync(join(dir,'index.md'),text);
      assert.equal(check().status,1,text);
    }
    writeFileSync(join(dir,'index.md'),'[Guide](guide.md#usage)\n');
    unlinkSync(join(dir,'guide.md'));
    assert.equal(check().status,1);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
