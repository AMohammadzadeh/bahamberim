# QA accounts

Verified against https://baham-berim.ir on 2026-11-07.

| Role | Username | Display name |
| --- | --- | --- |
| A (creator) | `event_a_1ee80591` | آزمایش رویداد الف |
| B (member) | `event_b_1ee80591` | آزمایش رویداد ب |

Use separate browser profiles for A and B. Check the signed-in identity before changing data.

Credentials on this Windows machine: `%LOCALAPPDATA%/BahamBerim/qa/accounts.private.json` (current-user access only). The JSON has `accounts[]` with `username`, `name`, and `password`; match by username. Read locally into the login action without printing passwords. This file is outside Git. On another machine, obtain credentials through the available private secret handoff; never guess, reset these accounts, or post secrets to issues.

Neither account had email or push attached when verified. Recheck before collaboration mutations so a later subscription does not trigger unintended deliveries. Use fresh, clearly named QA lists and verify every member is A or B; keep real-user content untouched. Preserve the original acceptance list `c0647d7a-a2c4-468b-9186-54630b737d73`.

Retained 2026-11-07 evidence fixtures (inspect before reuse):

- Collaboration list `7a32cd73-1acc-44be-8a41-ca7618d4c1ab`: A only, invitation revoked; place `550d8e05-f886-4983-8822-40453dc97f97` has one visit by B. Used for [lost updates #195](https://github.com/AMohammadzadeh/bahamberim/issues/195).
- Forms list `0c240b17-1d93-4854-a3db-f63ad5f1c804`: A only, two places and two visits.
- Earlier monkey-test list `99ce7050-60cf-441f-89fc-a1a6e6ea2891`: A only, one place; retained after permanent-deletion approval was rejected.

For exploratory testing, use [monkey-test](../.agents/skills/monkey-test/SKILL.md). Other confirmed findings: [spacing #196](https://github.com/AMohammadzadeh/bahamberim/issues/196), [dialog focus #197](https://github.com/AMohammadzadeh/bahamberim/issues/197), [narrow labels #198](https://github.com/AMohammadzadeh/bahamberim/issues/198).
