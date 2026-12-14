# BahamBerim

A shared "places we want to go" wishlist for friends and couples, built by two coding agents (Claude Code and Codex) that share one GitHub board under the owner's direction.

## Language

### Lists

**Shared list name (نام مشترک لیست)**:
The name chosen by the creator for the list, its invitations and its notifications.

**Personal list name (نام لیست برای من)**:
An optional name that only the member who chose it sees in their own list views.

### Places

**Want (بریم)**:
A member's own choice to go to a saved place. It can be ordinary or strong and can be taken back independently of anyone else's choice.
_Avoid_: vote, place priority, like

**Strong want (حتماً بریم)**:
A member's stronger choice to go to a saved place, carrying twice the weight of an ordinary want.
_Avoid_: high priority, super-like

### Agent loop

**Primary session** handles a bounded assignment from the shared GitHub queue.

**Independent reviewer** examines the PR in a fresh session that did not implement or fix it.

**Mode** is the owner-controlled roadmap setting for pulling, merging and deploying.

### Imports

**Inbox (ورودی)** is one person’s private collection of incoming shares. A share can be unresolved. It becomes a list place only after its owner chooses a destination.

**Move (انتقال)** puts a place in a destination and removes the original from its source. **Copy (کپی)** keeps the original there. Neither carries other members’ choices or visit history into another list.
