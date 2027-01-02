<div align="center">

<img src="assets/forge-squad.gif" width="340" alt="ForgeSquad logo — an amber signal travels through a network of connected agents" />

# ForgeSquad

**Structured AI-native engineering. From a requirement to a verified delivery.**

[![License: MIT](https://img.shields.io/badge/license-MIT-CE9A63.svg?style=flat-square)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.3.0--preview.3-CE9A63.svg?style=flat-square)](package.json)
[![Node.js](https://img.shields.io/badge/node-%3E%3D20-64748B.svg?style=flat-square)](package.json)
[![Local tests](https://img.shields.io/badge/local%20tests-25%2F25-22734D.svg?style=flat-square)](VALIDATION.md)

[Quick start](#quick-start) · [Architecture](#how-it-works) · [Commands](#commands) · [Português](docs/README.pt-BR.md)

</div>

---

ForgeSquad is a local-first toolkit for developers who use AI coding assistants. Instead of asking one agent to implement, test and approve its own work, define a plan, delegate isolated tasks, require independent evidence and track the exact Git commits that were validated.

It is built around Git, Node.js and auditable rules — without a required database, cloud service or API key for the toolkit itself.

## 0.3 preview — staged MCP foundation

This branch adds an **official SDK, read-only MCP server**, compact paginated status and scoped briefs, focused engineering/context skills and CI. The MCP does not launch agents or authorize writes. The optional local runtime adds explicitly authorized sessions, isolated worktrees and independent gates; see [runtime setup and limitations](docs/RUNTIME.md). No live model or token savings claim. See [MCP setup](docs/MCP.md), [research and milestone plan](docs/ROADMAP-0.3.md), and `npm run bench:context` for a synthetic byte-size comparison. Keep existing project-local installs and state; do not overwrite to upgrade.

## Why ForgeSquad?

| Challenge | ForgeSquad's approach |
| --- | --- |
| Agents edit the same files | Explicit path ownership and committed-diff validation |
| Work starts before dependencies are ready | A validated task DAG and eligibility checks |
| Context disappears between sessions | Persistent local state and checkpoints |
| A worker approves its own changes | Separate developer, QA and review roles |
| The validated commit changes | SHA-aware gates and drift detection |
| Small changes become expensive workflows | Configurable Fast, Feature and Sprint profiles |

## How it works

![Animated ForgeSquad workflow: human operator, supervisor, coordinator, parallel developers, handoff, independent QA and code review, revision loop, and acceptance for integration.](assets/workflow.gif)

| Role | Responsibility |
| --- | --- |
| Supervisor | Refine the request, freeze contracts and create the task plan |
| Coordinator | Schedule eligible tasks, manage resources and record decisions |
| Developer | Make scoped changes and submit reproducible evidence |
| QA | Verify the requested behavior independently |
| Reviewer | Review code, contracts, security and test quality independently |

Analyst and documenter roles can join when needed. The human operator authorizes the run and retains control of merges, deployments and production access.

## Quick start

### Prerequisites

- Node.js 20 or newer
- Git
- A target Git repository with at least one existing commit
- Your preferred coding assistant (optional for testing the local CLI)

### 1. Install the toolkit

Clone or download ForgeSquad, then from its root:

```sh
npm install -g .
```

The CLI is not published to npm. Both `forge-squad` and `forge` are installed; the examples use `forge-squad` to avoid command-name collisions.

### 2. Initialize a target project

From the root of your own Git project:

```sh
forge-squad init --adapter codex --profile feature --dry-run
forge-squad init --adapter codex --profile feature
forge-squad doctor
forge-squad prompt --adapter codex
```

The installer adds a project-local `.forge/` directory. It does **not** start agents, create a run, overwrite an existing installation or replace your existing `AGENTS.md`. If instructions already exist, review and incorporate the supplied template.

### 3. Plan before running

Paste the generated prompt into your chosen assistant. Ask the supervisor to inspect the project, divide the task into a DAG, assign paths, set acceptance criteria and estimate the work. Review `.forge/project.json` and `.forge/plan.json`; the bundled files are examples, not approved plans.

Only after the human operator authorizes the plan:

```sh
forge-squad validate
forge-squad start --authorized
forge-squad status
```

The coordinator claims tasks and delegates through capabilities available in the host. To resume after an interruption:

```sh
forge-squad resume
```

### No global install?

Run `node /path/to/forge-squad/bin/forge.mjs --help`, or use the manual installer from the toolkit root:

```sh
node scripts/install.mjs ../my-project
```

## Execution profiles

| Profile | Max tasks in flight | Suggested agent ceiling | Typical use |
| --- | ---: | ---: | --- |
| Fast | 1 | 3 | Small fixes and scoped improvements |
| Feature | 2 | 5 | Multi-layer features |
| Sprint | 4 | 8 | Larger parallel workstreams |

The CLI enforces the task WIP limit and owner restrictions. The coordinator is responsible for actual process/agent concurrency, resource locks and budget. Agent ceilings are not enforced by a process supervisor.

## Choose your coding assistant

| Adapter | Approach |
| --- | --- |
| [Codex](kit/adapters/codex.md) | Native delegation when available; otherwise separate sessions |
| [Claude Code](kit/adapters/claude.md) | Project instructions and host-provided subagents |
| [Octo](kit/adapters/octo.md) | Optional orchestration through the installed host |
| [Orca](kit/adapters/orca.md) | Host-specific CLI and skills; manual fallback |
| [Generic](kit/adapters/generic.md) | Explicit handoffs for other assistants or manual workflows |

```sh
forge-squad adapters
forge-squad prompt --adapter orca
```

Adapters are **operational guidance**, not autonomous execution drivers. ForgeSquad does not install or invoke these providers automatically. Live integrations must be validated against the installed host version and permissions.

## Commands

| Command | Purpose |
| --- | --- |
| `forge-squad init` | Install project-local rules and templates |
| `forge-squad doctor` | Validate the project configuration and Git baseline |
| `forge-squad prompt` | Generate a supervisor prompt for the selected adapter |
| `forge-squad validate` | Validate the task DAG and configuration |
| `forge-squad start --authorized` | Initialize a run after explicit human approval |
| `forge-squad status` | Inspect eligible tasks, gates and drift |
| `forge-squad summary [offset]` / `brief <id>` | Compact, read-only context |
| `forge-squad mcp <project-path>` | Local read-only MCP over stdio |
| `forge-squad resume` | Recover the recorded run |
| `forge-squad claim / handoff / gate / finish` | Record task transitions with JSON evidence |
| `forge-squad block / retry` | Handle blockers and controlled recovery |

See [the detailed command reference](kit/core/commands.md), [example handoffs](docs/usage.md), and [workflow contract](kit/core/workflow.md).

## A small example

A backend change and a frontend change can depend on the same specification. The coordinator may launch them in parallel after the contract is accepted; integration waits for both.

![Animated task DAG: shared contract unlocks backend and frontend in parallel; integration waits for both.](assets/task-dag.gif)

Each task has an owner and acceptance criteria. The worker submits its commit SHA, QA and review submit separate verdicts, and the coordinator checks the gates before recording the task as done.

## Project structure

```text
forge-squad/
├── bin/            # CLI entry point
├── scripts/        # Project installer
├── kit/
│   ├── core/       # Workflow, policies, command reference
│   ├── roles/      # Agent responsibility contracts
│   ├── skills/     # Task-specific guidance
│   ├── adapters/   # Host and tool integration guides
│   ├── templates/  # Plan, spec, architecture and acceptance
│   └── forge.mjs   # Local state and gate validator
├── tests/          # Local Git and CLI fixtures
└── upstream/       # Preserved, licensed reference
```

## Validation and boundaries

Run the local test suite:

```sh
npm test
```

The v0.2 release passed nine local tests using temporary Git repositories. The tests cover DAG eligibility, ownership, SHA drift, independent gates, rejection, installation and CLI prompts. See [VALIDATION.md](VALIDATION.md).

**Important:** ForgeSquad validates recorded structure, Git ancestry, ownership and evidence fields; it does not prove that an agent's report is truthful or provide a sandbox/security boundary. It does not automatically launch agents, merge branches, deploy to production or manage credentials. Live Codex, Octo and Orca integrations have not yet been tested.

## Contributing

Issues and pull requests are welcome. Keep changes focused, include reproducible tests and explain the behavior that changed. Read [CONTRIBUTING.md](CONTRIBUTING.md).

## License & credits

ForgeSquad is distributed under the [MIT License](LICENSE). You may use, copy, modify and distribute it, including commercially, subject to preserving the required copyright and license notice. The software is provided without warranty.

Inspired by the [AI Squad](https://github.com/lucasmarujo/ai-squad) workflow by Lucas Marujo. Its original MIT notice and reference files are preserved in [upstream/](upstream/ai-squad/) and [UPSTREAM.md](UPSTREAM.md). ForgeSquad extends the approach with local CLI validation, task DAGs, ownership and persistent execution state.

<div align="center">

**Build with intent. Ship with evidence.**

</div>

### macOS Intel and Apple Silicon
See the [macOS setup guide](docs/MACOS.md) for native Node/Git and Intel/Apple Silicon validation (Portuguese). Docker and live engines are separate opt-in integrations.
