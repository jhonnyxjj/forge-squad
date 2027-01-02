# ForgeSquad — Português

[English README](../README.md) · [Licença MIT](../LICENSE)

**Engineering workflows for AI-native developers.** Toolkit local para coordenação de agentes, DAG, ownership, gates independentes e retomada de sessão. Derivado conceitualmente e com referência licenciada ao AI Squad de Lucas Marujo; inspirado no DevPilot. Consulte [LICENSE](../LICENSE) e [UPSTREAM.md](../UPSTREAM.md). A referência original em upstream/ não é instrução ativa.

## Instalação v0.2: automática ou manual
Requer Git, Node 20+ e um repositório com pelo menos um commit (não cria commits por conta própria).
Na raiz do ForgeSquad extraído, instale a CLI localmente (não publicada no npm):
```sh
npm install -g .
```
Se outro software usar o comando `forge`, prefira `forge-squad`; alternativamente invoque `node /caminho/forge-squad/bin/forge.mjs` sem instalar globalmente. Na raiz do projeto:
```sh
forge init --adapter codex --profile feature --dry-run
forge init --adapter codex --profile feature
forge doctor
forge prompt --adapter codex
```
O `init` externo instala .forge, copia todos os adaptadores e seleciona apenas a preferência local. Não cria sessão, não roda agentes, não inicia o runtime e não sobrescreve .forge ou AGENTS.md. Revise .gitignore, AGENTS.md/template, project.json e plan.json: o exemplo não é plano aprovado. Edite os arquivos livremente antes de iniciar. O kit anterior continua instalável manualmente via `node scripts/install.mjs ../meu-projeto`. Uma instalação existente deve ser atualizada manualmente com revisão de diff e backup do estado, não reinicializada.
## Escolha do ambiente
Execute `forge prompt --adapter codex`, `octo`, `orca`, `claude` ou `generic` para obter um prompt de supervisor para colar na sessão do ambiente escolhido. Não precisa reinstalar para trocar de ambiente. Adaptação é orientação operacional, não um driver que despacha processos por conta própria. Leia os guias .forge/adapters/*.md. Octo: MCP opcional para lançar e acompanhar agentes. Orca: CLI e skills oficiais da versão instalada; fallback manual. Codex: delegação nativa quando disponível ou sessões distintas. Outros hosts: contrato generic.md. A compatibilidade real depende das capacidades e permissões do host; não há garantia universal.
## Executar após revisão
O supervisor prepara plano real, baseline Git, ownership e orçamento, solicita autorização e somente então o coordenador inicia:
```sh
forge validate
forge start --authorized
forge status
```
O comando histórico `node .forge/forge.mjs init --authorized` continua funcionando; ele inicializa a execução, não a instalação. Use o CLI no checkout central e não permita que o host crie branches não conformes. Nenhum deploy, merge remoto ou aprovação automática.
## Comandos e exemplo
Todos os comandos de mutação (exceto init) recebem caminho de JSON local contendo task, actor e campos específicos. Salve briefs/evidências sanitizadas em .forge-runtime/ (ignorado pelo Git). Use caminhos relativos; preserve evidências importantes fora do ambiente efêmero.
- claim: {"task":"T01","actor":"coordinator","worker":"dev1","branch":"forge/T01","baseSha":"FULL_SHA"}; antes crie branch/worktree em base autorizada.
- handoff: {"task":"T01","actor":"dev1","sha":"FULL_SHA","verdict":"PASS","summary":"...","checks":[{"criterion":"testes","status":"PASS","kind":"unit","evidence":"comando e exit code"}]}
- gate: mesmo formato, adicionar "role":"QA" ou "REVIEW", actor distinto. QA exige todos os critérios exatamente como no plano. Verdict PASS/FAIL/BLOCKED. Não registrar PASS com checks falhos.
- finish: {"task":"T01","actor":"coordinator","integrationEvidence":"referência de PR/integração conferida"}
- block: {"task":"T01","actor":"coordinator","reason":"causa"}
- retry: {"task":"T01","actor":"coordinator","reason":"correção autorizada"}; reconcilie trabalho anterior e crie branch em base limpa; não apague commits.
- status/resume: mostra estado, tentativas, elegíveis, SHA drift e histórico de snapshots.
```sh
node .forge/forge.mjs claim .forge-runtime/claim.json
node .forge/forge.mjs handoff .forge-runtime/handoff.json
node .forge/forge.mjs gate .forge-runtime/qa.json
node .forge/forge.mjs gate .forge-runtime/review.json
node .forge/forge.mjs finish .forge-runtime/finish.json
```
Ownership usa paths exatos ou prefixos dir/**, deny opcional. Valida diff de commit, incluindo origem/destino de rename; não impede uma edição no filesystem. Bases devem incluir os SHAs aprovados das dependências; monte branch de integração local com merge commits autorizados, sem auto-merge. QA/review em worktrees independentes no SHA. Estado com lock local + gravação por rename; em crash, verifique processo/lock e Git antes de remover lock residual manualmente. Se plano mudar, arquive state e evidências e inicie outro run após autorização (não sobrescreva histórico). 
## Limites v0.2
Sem runner de agentes/API, integração automática, dashboard ou autenticação de identidade. CLI valida estrutura, precedência, WIP, ownership e formato das evidências, não a veracidade dos testes. O agente operador aplica ambiente, locks de recursos, orçamento e permissões. O teto de agentes não é imposto sobre processos. Sem acesso a produção/segredos. Testes locais do toolkit: npm test (sem dependências).

## Prévia 0.3
Servidor MCP local e somente leitura, status compacto, brief por tarefa e skills de engenharia. Veja [configuração MCP](MCP.md) e o [plano de evolução](ROADMAP-0.3.md). Ainda não inicia agentes, não autoriza mutações e não mede economia real de tokens.

### macOS Intel e Apple Silicon
Veja [Forge Squad no macOS](MACOS.md) para preparação do MacBook, instalação de Node nativo e validação da CLI/MCP. A matriz CI verifica as duas arquiteturas.

## Runtime Session First
Consulte [RUNTIME.md](RUNTIME.md): execução local autorizada, sessões isoladas, estado JSON, worktrees e gates independentes. MCP somente leitura; piloto live e Octo ainda não validados.
