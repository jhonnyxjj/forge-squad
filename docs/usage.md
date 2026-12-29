# Detailed workflow example

Run these commands from the central project checkout after installing ForgeSquad. Review the generated example plan and set project-specific ownership, baseline and acceptance criteria before you authorize a run.

```sh
forge-squad validate
forge-squad start --authorized
forge-squad status
```

The coordinator prepares a Git branch and worktree named according to the workflow. A task must be eligible, and its base must contain the already accepted SHAs of its dependencies. Use an authorized local integration branch when multiple predecessors need to be included.

Example claim file (replace FULL_BASE_SHA with the actual complete commit SHA):

```json
{
  "task": "T01",
  "actor": "coordinator",
  "worker": "dev1",
  "branch": "forge/T01",
  "baseSha": "FULL_BASE_SHA"
}
```

```sh
forge-squad claim .forge-runtime/claim.json
```

After the developer commits, submit the actual SHA and evidence using the handoff format in [commands.md](../kit/core/commands.md). QA and review use independent worktrees and actor identities; QA must report every criterion in the plan. Then record the integration evidence.

```sh
forge-squad handoff .forge-runtime/handoff.json
forge-squad gate .forge-runtime/qa.json
forge-squad gate .forge-runtime/review.json
forge-squad finish .forge-runtime/finish.json
```

These are local recorded operations, not automatic execution of tests or model calls. Do not invent evidence or mark a missing test as PASS. Keep credentials out of input JSON; runtime state is ignored by Git. A changed SHA requires new verification. If a run is interrupted, use `forge-squad resume` and reconcile state against real Git refs and worktrees.

See [workflow.md](../kit/core/workflow.md) for permissions, state and gate boundaries.
