# Workflow controls

The owner sets one mode label on roadmap issue #44. The board reads [modes.yml](modes.yml) and stops restricted actions on invalid configuration. Freeze blocks new tickets, merges and deployments. An open issue labelled paused stops the loop.

[ADR 0008](../docs/adr/0008-shared-queue.md) replaces the dispatcher trial. Use one primary session. Retire any previously scheduled dispatcher invocations before resuming work. The old role command is read-only.
