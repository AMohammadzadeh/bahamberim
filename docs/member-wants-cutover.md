# Member wants: #240 cutover and rollback

The operator procedure for turning on per-member wants ([ADR 0007](adr/0007-per-member-wants.md)). #239 shipped an additive, inactive data release; #240 ships the screens, the write fence and this procedure. Nothing here runs automatically: the operator tool is absent from startup, health checks, migrations and the build, and **no step below is authorized by merging #240**. Each run needs the owner's cutover `go` on the PR, cross-model review, and a separate deployment authorization under [liara-deploy](../.agents/skills/liara-deploy/SKILL.md). Product approval of the design is not deployment permission. No production operation was performed to prepare this document.

## The tool and where it runs

`drizzle/operations/member-wants.mjs` (an ES module that depends only on `pg`). It ships inside the runtime image at `/app/drizzle/operations/`, because the runtime artifact admits `drizzle/` (`checkEntry` in `.agents/skills/liara-deploy/scripts/runtime-artifact.mjs`; `scripts/` is not admitted, which is why the earlier `scripts/` tool could never run in production). It runs **inside the running app container** through Liara's shell, using the container's own `DATABASE_URL` on the private network `bahamberim-net`; the operator never handles the connection string, nothing is exposed publicly, and no new service or runner is involved.

```text
liara app:shell --app baham-berim          # interactive shell in the app container (uid 1000, /app)
node drizzle/operations/member-wants.mjs status
node drizzle/operations/member-wants.mjs fence    --ack-240-cutover
node drizzle/operations/member-wants.mjs activate --ack-240-cutover
node drizzle/operations/member-wants.mjs unfence  --ack-240-cutover
node drizzle/operations/member-wants.mjs pause    --ack-240-cutover
```

Each command prints one JSON line of aggregates (no identifiers, content or connection details); errors print only the SQLSTATE. All are safe to rerun.

- `status`: `{active, converted, fenced, otherSessions}`.
- `fence`: sets `default_transaction_read_only = on` for the app's own role in this database, then ends every session of that role that began at or before a cutoff taken right after that change committed, and confirms none is left (`remaining: 0`). Every connection that began after the cutoff read the read-only default when it connected. The cutoff stays on the server at microsecond precision (a session setting compared with `backend_start`); it is never read into JavaScript, whose dates keep only milliseconds and would let a writer that started earlier in the same millisecond escape (review round 2, regression in the PostgreSQL test). This fences **every writer that uses `DATABASE_URL`, whatever its version**: each app instance including any leftover old replica, the cron endpoint, and old open pages. It needs no superuser: a role may set its own defaults and end its own sessions. Reads keep working, so the site stays up and this shell stays reachable.
- `activate` / `pause`: check their own precondition rather than trusting the earlier `fence`: the fence must be set, and a drain from a fresh cutoff (taken now, with the fence committed) must leave no earlier session of the role alive; otherwise they refuse and change nothing. Any writer that escaped is ended here, before the write. Then they write inside an explicit `READ WRITE` transaction; the output's `drained` counts sessions they ended. `activate` runs #239's `activate_member_wants()` (imports each current creator's place: high → «حتماً بریم», otherwise «بریم»; never overwrites wants or tombstones; durable completion); a rerun returns `already_completed: true` and imports 0. `pause` sets `active = false`, keeping wants, cursors and `converted_at`.
- `unfence`: resets the default and ends every earlier session again, so pooled read-only connections reconnect read-write.

What users see under the fence (#240 code): pages and lists load; any save answers «الان نمی‌شه چیزی ذخیره کرد. چند دقیقه دیگه دوباره امتحان کن.» and writes nothing; sign-in cannot complete (it writes a session); a page whose rendering writes (for example the first open of an invite page or an unsubscribe link) shows the error page. #240 keeps its database pool alive when sessions are ended (`pool.on("error")`, logged as a warning). An app instance that **restarts** during the fence cannot run its startup migration check, so it answers 503 until `unfence`; its process and shell stay up (fail-closed). The weekly reminder endpoint is refused at its first write, before it claims a recipient or sends anything.

Demonstrated locally on the production `Dockerfile`'s image with a private database network, a non-superuser owner role and two replicas (transcript in PR #245): a pre-fence writer busy in a long query is ended by `fence`; a writer that turned read-only off after the fence is ended by `activate` before it imports; the shipped tool, run inside the container, ends a writer that began in the cutoff's own millisecond. The PostgreSQL behaviour is also a test (`src/lib/core/member-wants-operations.pg.test.ts`, run in CI against a throwaway database and role), including that boundary and the refusal when an earlier session cannot be ended.

## What #240 changes that the procedure relies on

- **No priority writes.** The add and edit forms have no priority; the server ignores a `priority` value even if one arrives, and the edit statement neither sets nor compares it. Places added by #240 keep the column default `normal`. So #240 code, active or not, never changes the legacy data the conversion reads.
- **Old pages cannot write place state.** Every add, edit, delete, restore, set-location, visit, visit-edit, visit-delete, reopen and want call carries `WRITE_PROTOCOL` (`src/lib/write-protocol.ts`, currently 2). A page opened before #240 sends none and is refused before anything is read or written («این صفحه قدیمیه. صفحه رو تازه کن و دوباره امتحان کن.»), tested per action for omitted, older and unknown versions (`src/app/actions/places.test.ts`). Membership, list, type, invite, account and push actions do not read or write priority or wants and mean the same in both versions (a membership removal deletes that member's wants through the database's own cascades), so they are not versioned; during activation the fence stops them too.
- **Inactive means invisible.** Before activation, or while paused, #240 shows no seats, no accent pins and no first-open cue, and offers no want action; lists and the weekly reminder order by stored wants (none before activation, so newest first). There is no priority marker to fall back to.
- **Want commands follow ADR 0007** (`src/lib/want-sync.ts`): explicit level, one request in flight per place, the page's stream UUID and sequence kept, unsent taps coalesced, a conflict shows the current state and is never replayed, an unknown outcome is checked, not retried.

## Why the pre-activation deploy window is safe

During an ordinary deploy, the previous release and #240 may both serve for a moment. Before activation that is supported: the previous release writes priority as it always did and the conversion reads it later; #240 writes no priority; automatic wants are dormant on both until `converted_at` is set; and old pages that reach #240 are refused. The unsupported case is **a pre-#240 binary writing after activation**: the fence makes that impossible during activation, and step 4 is the gate before `unfence`.

## Release and cutover, in order

1. **Gates.** Product acceptance of the final UI/doc head, cross-model review, the owner's cutover `go` on the PR, and a deployment authorization naming this cutover. Record the old and new release ids and the main SHA privately.
2. **Backup.** Take and verify a manual database backup per the deployment skill (timestamp, name, nonzero size); record it.
3. **Deploy #240 normally** from `main` via liara-deploy (no migration). Expect `/api/health` 200 `{"ok":true}`; wants stay inactive (newest-first lists without seats for a short window; no conversion on boot).
4. **Prove only #240 serves.** Liara shows the #240 release READY and active and no earlier release running; the release verifier's asset-hash identity passes on every origin. Asset hashes show which build answered, not that no other instance exists; the instance inventory comes from Liara's release state. During the fence this does not affect safety (the database refuses every writer); it is what makes `unfence` safe, so recheck it right before step 7. If anything is unclear, stop here; nothing has changed.
5. **Fence.** `liara app:shell --app baham-berim`, then `status` (expect `fenced:false, active:false, converted:false`) and `fence --ack-240-cutover` (expect `fenced:true, remaining:0`). Do not deploy, restart or scale while fenced.
6. **Activate.** `activate --ack-240-cutover`. Keep the aggregate JSON (`imported`, `skipped_creator` = skipped **places**, `preserved`, `already_completed`) with the release record. If the shell drops, reconnect and run `status`: `converted:true` means it committed; otherwise rerun `activate`.
7. **Unfence.** Recheck step 4, then `unfence --ack-240-cutover` (expect `fenced:false, remaining:0`) and `status` (expect `active:true, converted:true`). Health 200 on every origin.
8. **Verify** with the QA accounts in `docs/qa-accounts.md` on a fresh QA list: seats appear; A adds, B taps, both see «هر دو گفتید بریم» in details and the accent pin; the order changes only on reload; no email or push is sent for a want (the accounts have neither attached; mail diagnostics show no new sends for the taps), while add/visit notifications keep their behaviour. Record redacted evidence in the release.

## Rollback

Prefer the feature pause; a binary rollback is a second, separate step.

- **Pause (first choice).** In the shell: `fence`, `pause`, `unfence` (all `--ack-240-cutover`), then `status` (`active:false, converted:true`). Seats, accent pins and the cue disappear; stored wants keep ordering lists and the reminder; nobody can change them meanwhile; priority does not come back. Go-again and every done → to-do transition still clear the old round and rotate its generation (#239 reset semantics in #240 code), without selecting a want.
- **Binary rollback**, only after a pause and unfenced: to code that contains #239's reset semantics, i.e. `main` at `749378962b8398385b6303e78fa8a539b0d639d9` (#244) or later, never anything older. That release shows the priority UI again with the **legacy** values (places added since read `normal`; no want is translated back into priority). It has no pool error listener, so **never `fence` while it serves**: ending its sessions would stop its process. Before any later reactivation, verify that every writer used since the pause contained the reset semantics, or prove that an older binary accepted **zero** place, visit and membership writes; if one did, stop and get a separately reviewed reconciliation plan. After #241 drops the priority column, a binary rollback to priority screens is invalid; follow #241's plan.
- **Reactivate** after either: deploy #240 again (steps 3 and 4), then `fence`, `activate` (returns `already_completed: true`, imports 0, keeps the current round's choices and deliberate clears), `unfence`. Places created during the pause get no imported want.
- **Wants made after the cutover** survive both rollbacks in the database, invisible to priority screens, and count again on reactivation unless their round was reset meanwhile.
- **Stuck fence** (the operator lost the shell after `fence`): reconnect and run `unfence`; the app shell stays reachable because the process keeps running. Never clear `converted_at`, delete wants, or restore a backup as an improvised rollback; a data restore has its own authorization and write-loss consequences.

No tool in this ticket drops a column, sends a notification, or runs any of these steps by itself.
