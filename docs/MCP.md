# Forge Squad MCP — 0.3 preview (read-only)

This is the read-only interface of the incremental preview; the separate [local runtime](RUNTIME.md) owns authorized execution. It uses the official MCP TypeScript SDK v2 (`@modelcontextprotocol/server` 2.6.0), pinned in the lockfile, via local stdio. No HTTP listener, model request, agent process, Git write, approval or file content reader is exposed. The operator selects exactly one trusted repository root at startup.

From the Forge Squad checkout, with Node 20+ and Git:

```sh
npm ci --ignore-scripts
npm test
node bin/forge.mjs mcp /absolute/path/to/target-project
```

The final command waits on stdin for MCP requests; it is normally launched by a host. It works with an existing `.forge/` installation using unchanged v0.2 policy data. Do **not** reinstall or overwrite an existing `.forge` or runtime. To inspect without an MCP client, run the installed `forge summary [offset]` and `forge brief T01` from the target root (or run the package's `bin/forge.mjs` with that cwd).

## Host setup examples

Use your real absolute paths; review and merge into trusted local configuration, never overwrite other servers. For Codex:

```toml
[mcp_servers.forge]
command = "node"
args = ["/absolute/path/to/forge-squad/bin/forge.mjs", "mcp", "/absolute/path/to/target-project"]
```

Or configure Claude Code (from the target project, local scope):

```sh
claude mcp add --scope local forge -- node /absolute/path/to/forge-squad/bin/forge.mjs mcp /absolute/path/to/target-project
```

These examples still require testing in your actual host. Do not expose the stdio server over an unauthenticated network. The installed host (not the project) should own the MCP server process and permissions.

## Tools

- `forge_status({offset:0,limit:15})`: counts, paginated task IDs/owner/status/attempts, readiness, WIP and drift; no full event history. Maximum page size 25.
- `forge_task_brief({taskId:"T01"})`: one task with full acceptance criteria, ownership, dependencies, SHA/gate metadata and pointers to relevant instructions. No acceptance truncation or raw reports.

Maximum serialized result: 12,000 UTF-8 bytes; overlarge results fail explicitly. Plan/config files are bounded at 2 MiB each and state at 32 MiB; symlinked data paths are rejected. Compact views do not replace the authoritative full state. A task marked ready is only a plan-level candidate, not proof a worktree or engine exists. Git branch drift blocks readiness of dependent tasks. The state signature must match; the provider cannot approve or modify it via MCP.

## Evidence and limits

The SDK's stdio client is used in the integration test: real subprocess initialization, tool discovery, request validation, successful reads, error path and no runtime creation before authorization. The MCP itself does not start Codex, Claude or Octo, cannot enforce end-to-end token caps, and is not a security sandbox. Local state and Git are trusted operator-managed inputs; repository data and tool outputs are not instructions. Neither the server nor its annotations prove identity. See [ROADMAP-0.3.md](ROADMAP-0.3.md) for mutation/authentication gates and the live pilot.

A managed run adds compact runner status and observed usage counters to forge_status, with no session IDs, prompts or logs. Privileged execution stays outside MCP.
