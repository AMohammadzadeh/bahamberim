# Member wants: #240 cutover and rollback

The operator procedure for turning on per-member wants ([ADR 0007](adr/0007-per-member-wants.md)). #239 shipped an additive, inactive data release; #240 ships the screens and this procedure. Nothing here runs automatically: the activation tool is absent from package startup, health checks, migrations and the build, and **no step below is authorized by merging #240**. Each run needs the owner's cutover `go` on the PR, cross-model review, and a separate deployment authorization under [liara-deploy](../.agents/skills/liara-deploy/SKILL.md). Product approval of the design is not deployment permission. No production operation was performed to prepare this document.

## What #240 changes that the procedure relies on

- **No priority writes.** The add and edit forms have no priority; the server ignores a `priority` value even if one arrives, and the edit statement neither sets nor compares it. A place added by #240 code keeps the column default `normal`. So #240 code, active or not, never changes the legacy data the conversion reads.
- **Old pages cannot write.** Every add, edit, visit, visit-edit, visit-delete, reopen and want call carries `WRITE_PROTOCOL` (`src/lib/write-protocol.ts`, currently 2). A page opened before #240 sends none; the server refuses it before reading or writing anything, with «این صفحه قدیمیه. صفحه رو تازه کن و دوباره امتحان کن.». Its priority is never translated into anyone's want. (An old page whose action id no longer exists in the new build fails earlier, also without writing.)
- **Inactive means invisible.** Before activation, or while paused, #240 shows no seats, no accent pins and no first-open cue, and offers no want action; lists order by stored wants (none before activation, so newest first). There is no priority marker to fall back to.
- **Want commands follow ADR 0007** (`src/lib/want-sync.ts`): explicit level, one request in flight per place, the page's stream UUID and sequence kept, unsent taps coalesced, a conflict shows the current state and is never replayed, an unknown outcome is checked, not retried.
- **Release identity.** The release verifier compares exact asset hashes of the validated artifact on every origin (`scripts/release-verifier`), which proves which build answers.

## Why the pre-activation deploy window is safe

During an ordinary rolling deploy, the previous release (#239's main) and #240 may both serve for a moment. Before activation that is supported: the previous release writes priority as it always did and the conversion reads it later; #240 writes no priority; automatic wants are dormant on both until `converted_at` is set; and old pages that reach #240 are refused. The only unsupported overlap is **any pre-#240 binary accepting writes after activation**, which the fence below removes.

## Release and cutover, in order

1. **Gates.** Product acceptance of the final UI/doc head, cross-model review, the owner's cutover `go` on the PR, and a deployment authorization naming this cutover. Record the old and new release ids and the main SHA privately.
2. **Backup.** Take and verify a manual database backup per the deployment skill (timestamp, name, nonzero size); record it.
3. **Deploy #240 normally** from `main` via liara-deploy. #240 has no migration. Expect `/api/health` 200 `{"ok":true}`; wants stay inactive (users briefly see newest-first lists without seats). Keep this window short.
4. **Prove only #240 runs.** Liara shows the #240 release READY and no earlier release running; the release verifier's asset-hash identity passes on every origin. Do not continue on any doubt.
5. **Close the upstream fence.** Turn the website app off in Liara (its stop/shutdown control). This is upstream of every app version: no instance of any release accepts a request until it is started again. Expect a short outage (minutes).
6. **Activate.** From the authorized private operator environment, with the existing `DATABASE_URL` of the verified target: `node scripts/member-wants-cutover.mjs activate --ack-240-cutover`. It locks the lifecycle row, takes `SHARE` locks on lists, places and memberships, imports each current creator's place (high → «حتماً بریم», otherwise «بریم»; done places included, hidden) without overwriting wants or tombstones, sets `converted_at` and `active` in one transaction. Keep the aggregate JSON (`imported`, `skipped_creator` = skipped **places**, `preserved`, `already_completed`) with the release record; it holds no identifiers or content. A lost connection can hide a committed result: inspect `want_lifecycle` privately and rerun the same command; a completed rerun imports 0 and never resurrects a cleared choice.
7. **Reopen.** Start the same #240 release in Liara (no redeploy). Health 200; verifier identity passes again.
8. **Verify** with the QA accounts in `docs/qa-accounts.md` on a fresh QA list: seats appear; A adds, B taps, both see «هر دو گفتید بریم» in details and the accent pin; the order changes only on reload; no email or push is sent for a want (the accounts have neither attached; mail diagnostics show no new sends for the taps), while add/visit notifications keep their existing behaviour. Record redacted evidence in the release.

## Rollback

Prefer the feature pause; a binary rollback is a second, separate step.

- **Pause (first choice).** Close the fence (app off), run `node scripts/member-wants-cutover.mjs pause --ack-240-cutover`, start the same #240 release. Seats, accent pins and the cue disappear; the stored wants keep ordering the lists (nobody can change them meanwhile); priority does not come back. Wants, cursors and `converted_at` are kept. Go-again and every done → to-do transition still clear the old round and rotate its generation (#239 reset semantics in #240 code), without selecting a want.
- **Binary rollback**, only after a pause: to code that contains #239's reset semantics, i.e. `main` at `749378962b8398385b6303e78fa8a539b0d639d9` (#244) or later, never anything older. That release shows the priority UI again with the **legacy** values: places added since the cutover read `normal`, and no want is translated back into priority (no dual write). #240 pages that reach it send an extra protocol argument that it ignores. Its writes are safe because it holds the reset semantics. Before any later reactivation, verify that every writer used since the pause contained those semantics, or prove that an older binary accepted **zero** place, visit and membership writes; if one did, stop and get a separately reviewed reconciliation plan (durable completion prevents reimport but cannot repair missed round resets). After #241 drops the priority column, a binary rollback to priority screens is invalid; follow #241's plan.
- **Reactivate** after either: deploy #240 again under steps 3 to 7 (the fence included) and run `activate`; it returns `already_completed: true`, imports 0, keeps the current round's choices and deliberate clears, and leaves rounds reset meanwhile empty. Places created during the pause get no imported want; people choose organically.
- **Wants made after the cutover** survive both rollbacks in the database, invisible to priority screens, and count again on reactivation unless their round was reset meanwhile.
- Never clear `converted_at`, delete wants, or restore a backup as an improvised rollback; a data restore has its own authorization and write-loss consequences.

No tool in this ticket drops a column, sends a notification, or runs any of these steps by itself.
