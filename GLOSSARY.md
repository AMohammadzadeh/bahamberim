# BahamBerim

A shared "places we want to go" wishlist for friends and couples, built by two coding agents (Claude Code and Codex) that share one GitHub board under the owner's direction.

## Language

### Places

**Want (بریم)**:
A member's own choice to go to a saved place. It can be ordinary or strong and can be taken back independently of anyone else's choice.
_Avoid_: vote, place priority, like

**Strong want (حتماً بریم)**:
A member's stronger choice to go to a saved place, carrying twice the weight of an ordinary want.
_Avoid_: high priority, super-like

### Agent loop

**Role**:
A standing thread that holds one charter's judgment, product or technical, takes direction from the owner and turns it into dispatched work. It keeps no state of its own; what it knows comes from the board.
_Avoid_: manager, lead, orchestrator

**Dispatcher**:
The one thread per role allowed to claim tickets and launch workers; in practice the role thread while it runs a batch.
_Avoid_: scheduler, router

**Worker**:
A top-level thread that carries out one explicit instruction (implement an issue, review a PR, run the merge pass on a PR, write an issue) and then ends.
_Avoid_: subagent, implementer subagent (an in-process child, which is still not allowed)

**Mode**:
The single operating state the whole loop is in, `normal` or `freeze`, deciding whether restricted actions (merge, deploy, pulling a ticket) are allowed.
_Avoid_: status, phase (a phase is a roadmap stage)

**Batch**:
A bounded piece of direction the owner hands a role: a number of tickets or a time box, ended by finishing it or by a stop condition.
_Avoid_: run, sprint, campaign

**Digest**:
A role's report to the owner at the end of a batch or on request: what shipped, what is verified, what is active, what is blocked, what is next, and one recommended decision per owner item.
_Avoid_: status update, standup, tick summary (the three-line `/next` output)
