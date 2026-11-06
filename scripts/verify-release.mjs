import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { verifyRelease } from './release-verifier/index.mjs';
import { browserProbe } from './release-verifier/browser.mjs';

try {
  const { values } = parseArgs({ options: { target: { type: 'string' }, report: { type: 'string' }, 'authorize-production': { type: 'string' } } });
  if (!values.target || !values.report) throw Error('target_and_report_required');
  const report = await verifyRelease(JSON.parse(await readFile(values.target, 'utf8')), {
    authorization: values['authorize-production'], token: process.env.GLITCHTIP_READ_TOKEN, browserProbe,
  });
  await writeFile(values.report, JSON.stringify(report, null, 2) + '\n', { mode: 0o600 });
  console.log(JSON.stringify(report));
  process.exitCode = report.ok ? 0 : 1;
} catch {
  // Never echo parse errors, URLs, HTTP bodies, browser diagnostics or credentials.
  console.error(JSON.stringify({ version: 1, ok: false, reason: 'invalid_target_or_verifier_failure' }));
  process.exitCode = 2;
}
