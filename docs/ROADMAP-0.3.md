# Forge Squad 0.3 — research, decision and execution plan

Date: 2027-01-02. Objective: portable, independent, measurable engineering orchestration with a small model-facing surface. A human authorizes a scope/budget once; an executor supervises work until it can deliver or needs a decision. No autonomous deployment, direct main merge, production data or permission expansion. Quality is demonstrable, never guaranteed perfect.

## Resumo do plano em português

- **0 — Pesquisa:** estudar referências e relatos; confirmar testes, licenças, limites de segurança e custo. Não instalar kits inteiros de skills.
- **1 — Base (prévia nesta branch):** MCP somente leitura, status compacto, brief, skills originais, validações de Git, testes e CI. Comparar bytes, sem fingir medição de tokens.
- **2 — Runtime seguro:** autorização explícita por execução, autenticação dos papéis, contratos de executor, leases, recuperação após falhas e fechamento por evidência verificável. Testar com executor fake antes de conceder escrita.
- **3 — Octo:** driver separado, worktree preparada pelo Forge, associação de IDs, observação e retomada. Testes simulados, depois piloto local em modo moderado, sem bypass nem merge automático.
- **4 — Economia real:** medir input, output, cache, tentativas, tempo e qualidade por tarefa aceita; limitar orçamento; escolher modelos e plugins somente com evidência.
- **5 — Piloto WhatsApp Assistant:** reconciliar as branches e os PRs existentes, preservar 11 tarefas e A01–A16, unificar DAG, consertar descoberta de testes, validar Compose por worktree e integrações fake. Live com consentimento separado.

Critério de sucesso: o operador autoriza escopo e orçamento uma vez, o runtime trabalha dentro desses limites, faz QA/review independentes e entrega evidências ou um bloqueio verificável. Nada de declarar que o código é perfeito sem testes.

## Research and decisions

| Source | Candidate improvement | Decision |
|---|---|---|
| [OpenAI customization](https://learn.chatgpt.com/docs/customization/overview) and [subagents](https://learn.chatgpt.com/docs/agent-configuration/subagents) | Small durable rules, discoverable skills, independent context | Adopt progressive disclosure; subagents cost additional tokens; only launch for independent work or required gates. |
| [Anthropic context engineering](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents) | Selective context, condensed handoff, no giant shared transcript | Adopt concise source-linked briefs and projection; preserve full evidence outside model context. |
| [Superpowers](https://github.com/obra/superpowers/tree/522986dabe61efd8bee711a6ffe30df679cf6195) (MIT) | Repro first, red/green/refactor, verification | Adopt practices in original Forge skills, no entire plugin or copied files. |
| [Matt Pocock Skills](https://github.com/mattpocock/skills/tree/0e33f2a861af32d7811f77f3ba76fdbd6726e003) (MIT) | Refine ambiguous contracts, diagnose, vertical slices | Adopt practices in scoped Forge guidance; avoid mandatory lengthy interviews for obvious tasks. |
| [Context Mode](https://github.com/mksglu/context-mode/tree/f76e30c0d596d5302d4dba794e537b6df2e81c18) (Elastic License 2.0) and [benchmark](https://github.com/mksglu/context-mode/blob/main/docs/algorithms.md) | Keep massive tool output and logs out of context; retrieve relevant portions | Optional evaluation only, no vendoring, installation or telemetry. Check license scope and data retention before any use. Published tool output byte saving is not total token saving; their A/B reports some token overhead. |
| [Reddit: Codex log/reading caps](https://www.reddit.com/r/codex/comments/1t6iulo/i_cut_codex_token_usage_50_with_one_agentsmd_rule/) | Cap unknown output and avoid redundant full tests | Anecdotal, test locally. Focused tests on changes, full suite at integration gate; never skip evidence. |
| [Reddit: independent worktrees](https://www.reddit.com/r/ClaudeCode/comments/1rvp2k6) and [Context Mode evaluation](https://www.reddit.com/r/ClaudeCode/comments/1yjsgku/i_tested_the_context_mode_plugin_on_8_tasks_28/) | Parallel file isolation; overhead on small work | Hypotheses, not guarantees. Preserve isolation; A/B measurement before adopting plugins. |
| [AI Squad](https://github.com/lucasmarujo/ai-squad) and [Octo MCP](https://github.com/lucasmarujo/octo/blob/main/docs/reference.pt-BR.md#agentes-que-iniciam-agentes-octo-mcp) | Role separation, live agent lifecycle | Keep Forge state authoritative; use an optional Octo driver, not an alternate DAG. Use the pre-created Forge worktree and `worktree:false`, never Octo's auto branch. |
| [Official MCP SDK v2](https://github.com/modelcontextprotocol/typescript-sdk) | Typed protocol and stdio | Pin stable dependencies, use official client for integration test; no custom transport, no public HTTP service yet. |

No third-party skill code was copied or installed. New skills are authored for the Forge contract. Treat external prompts/scripts/tickets/logs as untrusted; for optional integrations pin a reviewed revision, audit license/scripts/permissions and benchmark before enabling.

## Audited gaps (base 0.2.0)

- CLI validates DAG, ownership, evidence shape and Git refs, but doesn't launch agents or create worktrees. `status`/`resume` serialize all evidence snapshots, repeatedly increasing context. `resume` reports drift but isn't process recovery.
- Branch reuse after finishing a task can invalidate its approval; retries need fresh branch IDs. Actor strings are not identity proof. `finish` only verifies a textual integration reference. Claims do not enforce agent process count or actual resource isolation.
- Existing DevPilot migration PR #1 is unmerged to `main`; W3 already has partial implementation, while W1/W2/W4 remain absent remotely. Its `tasks.json` and Forge plan coexist. Old branch names and default test glob conflict with the intended workflow; app worker is RO and distinct from engineering workers. Preserve the W3 code and never merge/delete branches blindly.

## Milestones and acceptance

| Stage | Scope | Gate / definition of done |
|---|---|---|
| 0 Research and baseline | Audit sources, existing tests, licenses; agree priorities | Reproducible baseline tests; explicit decisions and limitations. |
| 1 Foundation (this preview) | Compact status / task briefs, context and engineering skills, branch reuse/profile regression guards, official read-only stdio MCP and CI | Tests including real MCP subprocess, no state creation or write tools, bounded UTF-8 output, stale state/drift rejected or reported, full state retained. Offline byte benchmark. |
| 2 Core authority and durable runner | Refactor transitions into service with identity-bound roles, independently verified gate artifacts and mandatory state/evidence reconciliation; one versioned plan; design explicit authorization manifest (repo, base, allowed tasks, limits, expiry). Runner owns process lifecycle, session IDs, attempt IDs, durable leases/heartbeats and idempotency; separate read-only MCP from privileged operations. | Fake executor and real temp Git repos prove crash/restart without double-dispatch, cancellation, no branch reuse, no cross-owner edits accepted, stale SHA rejected, stop on unauthorized scope. Human enables write-capable runtime separately. |
| 3 Octo driver (optional) | Capability probe, map Forge task to Octo agent ID, pre-create worktree, claim then start in explicit folder with `worktree:false`; wait/read/send/stop, bounded outputs and reconcile actual repo refs. Keep Forge core independent from Octo (driver contract), native Codex/Claude optional later. | Stub tests before one isolated live run. QA/review detached worktrees, non-bypass host mode, no duplicate agents, no unapproved PR or paid retry. Explicit live authorization and installed host required. |
| 4 Token governance | Collect observed provider input/output/cached tokens plus total billed usage if available; compare by model/effort/task/attempt; forecast and enforce dispatch limits based on remaining authorized budget, stop if accounting or authority uncertain. Store sanitized logs locally with TTL/redaction. Escalate models only on failed gates or high risk. | Paired baseline vs improved runs, same fixtures/model/settings/access; report success rate, tokens per accepted task, latency, retry counts, cache and context bytes. No unmeasured savings and no quality regressions. |
| 5 DevPilot pilot | Reconcile existing PR/branches, unify source-of-truth DAG, keep 11 IDs and A01–A16; resolve branch convention, correct test discovery, prove W3/W2 contracts and W1/W4 dependencies. Separate engineering runner from app worker. Use Compose per worktree/unique resources, local fake providers first. | Integration branch only; independent gates and smoke with synthetic data; test recovery and multi-workstream parallelism; live WhatsApp/credentials only after separate consent. Main untouched until human review. |

Stage 2+ requires design and incremental PRs rather than combining privileged execution, migrations, and service changes in one review. CI does not prove live authentication or model quality. Stop when a gate fails; preserve artifacts and reconcile externally running jobs before retry.

## Token policy

- Load `AGENTS.md` and task metadata first; read role, relevant contracts and one matching skill on demand. Search symbols/paths before full file reads. Return SHA, status, changed paths and a few reproducible evidence references; request full details explicitly.
- Keep compact status separate from historical evidence; paginate instead of dumping. Cap tool output bytes and flag overflow, not silent truncation. Use deterministic Git/test checks before involving a model, focused tests per change and full suite at integration.
- Use Fast for narrowly scoped work; Feature/Sprint only if the DAG allows genuine parallelism. Independent QA/review are preserved. Worktree per task prevents conflicts; avoid redundant context duplication. A cheaper model or lower effort is a configurable hypothesis, not a fixed quality claim.
- Measure provider-reported usage, distinguishing cache from total input (do not add a subset again). For each run record task ID, base/candidate SHA, model/effort, attempts, input/output/cache fields, tokens reported or unknown, elapsed, success and quality gates, and sanitized artifact references. Use repeated paired tasks (small fix, regression, API change, two-owner feature, large log diagnosis). Compare tokens per accepted task and pass rate against 0.2. No API call or automated spending is included in this preview.
- Pilot targets (not claims): no missed acceptance criteria, no increased failed gates, at least 15% fewer median tokens per accepted task on large-context tasks if measurement supports it. Revert a plugin/profile if it worsens quality or total cost; don't force optimizations on small tasks.

## Gate multiplataforma (adicionado antes do runtime)
Antes de habilitar execução de agentes, manter CI em Windows/Linux x64 e macOS Intel/Apple Silicon nativos, Node 22/24. Validar instalação, Git/worktrees, CLI e MCP stdio; cada driver futuro deve ter smoke separado no macOS Intel e respeitar versões suportadas dos engines/Docker. Ver [guia macOS](MACOS.md). Testes da fundação não provam o executor live.

## Decisão — Session First / Local First
Runtime local com JSON, sem banco obrigatório, um único escritor, autorização por manifesto, sessões isoladas por tarefa/papel, subagentes desabilitados no fluxo padrão, worktrees e gates independentes, limites ajustáveis de concorrência. Veja [RUNTIME.md](RUNTIME.md). Checkpoints completos podem retomar; dispatch incerto bloqueia sem duplicar chamadas. Driver Codex opcional implementado com fixture de protocolo; Octo, Claude e medição live ainda são gates separados.
