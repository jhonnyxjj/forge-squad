# Forge Squad runtime — prévia local

## Decisões de arquitetura
- Session First: uma sessão de provedor por tarefa/papel, contexto delimitado pelo brief de até 12 KiB, sem transcript compartilhado. Sessões concluídas não são reexecutadas. Não reutilizamos uma sessão entre especialidades/tarefas nesta prévia; reutilização intra-seção só após testes de vazamento e reconciliação de sessão.
- Estado local JSON, sem banco de dados, sem Docker obrigatório. .forge-runtime/state.json continua sendo a fonte de verdade de tarefas. runner.json registra intenção de dispatch, IDs, uso observado, checkpoints e integração. Gravação por arquivo temporário + fsync + rename e trava exclusiva local. Sem compartilhamento do diretório de runtime entre máquinas.
- O MCP continua somente leitura; o operador autoriza a execução por CLI. Nenhum modelo recebe poderes para iniciar outro agente pelo MCP Forge. O supervisor determinístico usa o DAG, ownership e orçamento, sem uma sessão de IA consumindo tokens só para coordenar.
- Um worktree de desenvolvimento por tarefa, QA e review em worktrees detached distintos no SHA candidato. Apenas o runner faz commits e integra na branch local forge/<run>/integration; a branch de origem permanece intacta.
- Um conjunto de tarefas independentes por lote, no máximo um dev por ownership. Perfis fast/feature/sprint limitam 1/2/4 tarefas concorrentes; configure maxWorkers conforme máquina (1 no início, 2 no Mac 16 GB como hipótese, mais só após medir). O limite é de tarefas/sessões ativas, não de papéis cadastrados. QA e review são sequenciais por tarefa.
- Não há retry automático pago. Checagem real por critério, review independente e checagem final na integração. Um resultado PASS de modelo não substitui o comando de teste. Não garante correção perfeita nem isolamento de segurança contra código local malicioso.

## Como usar
1. Instale o Forge em checkout limpo, ou migre o kit existente sem sobrescrever plano/config/estado. Revise a propriedade dos caminhos, passos, critérios e dependências. Commit o plano e as instruções antes do run. Use Git com nome/e-mail configurados.
2. Crie um manifesto JSON e revise os comandos: eles são executados localmente sem shell (argv), inclusive sobre código alterado. Utilize repositórios confiáveis e dados sintéticos. Não inclua segredos.
3. O único driver live desta prévia é Codex CLI opcional. Instale e autentique separadamente, verifique versão e sandbox do host; não há instalação automática, bypass de sandbox ou chamadas pagas nos testes. Octo ainda exige contrato de telemetry/retomada validado; Claude ainda não tem driver.
4. Se o projeto exige dependências em cada worktree, autorize opcionalmente `prepare` (lista de argv; por exemplo npm ci --offline --ignore-scripts usando o executável adequado ao host). Rodada em DEV, QA e QA final; REVIEW permanece somente leitura. Preparação não pode modificar arquivos rastreados/não ignorados ou HEAD. Não copie node_modules/.env entre worktrees. Para tarefas só de evidência (por exemplo auditoria de baseline), `allowNoChange` pode listar IDs explicitamente; QA/review e comandos reais continuam obrigatórios.
5. Base autorizada = SHA completo de HEAD, deve conter a baseline do projeto. Inclua todas as dependências das tarefas selecionadas. Um comando autorizado por critério, definido pelo operador; pode ser node, npm (em Windows prefira node e o caminho do npm-cli.js em vez de .cmd), etc.

Exemplo de manifesto (substitua os valores/critério pelo plano real):
```json
{
  "version": 1,
  "driver": "codex",
  "baseSha": "FULL_HEAD_SHA",
  "taskIds": ["T01"],
  "maxWorkers": 1,
  "maxCalls": 3,
  "maxTokens": 40000,
  "maxMinutes": 30,
  "checks": {
    "T01": [
      {"criterion": "Prove requested behavior using a reproducible test", "argv": ["node", "--test", "tests/feature.test.mjs"]},
      {"criterion": "Verify no regression in affected paths", "argv": ["node", "--test", "tests/regression.test.mjs"]}
    ]
  }
}
```

```sh
node /absolute/forge-squad/bin/forge.mjs run --authorized /absolute/manifest.json --step
node /absolute/forge-squad/bin/forge.mjs run-status
node /absolute/forge-squad/bin/forge.mjs run-resume --authorized /absolute/manifest.json
```

O parâmetro --step pausa após o lote; retire-o para processar o escopo completo. Um run pausado ou interrompido em checkpoint comprovadamente completo exige o manifesto idêntico, assinatura de plano e SHA de integração válidos. Ctrl+C interrompe o despacho, mas não prova que descendentes do processo externo terminaram; um dispatch incerto fica bloqueado, não é repetido. Se a máquina cair e deixar runner.lock, confirme PID/host, sessões e Git antes de remover apenas a trava residual; nunca remova o journal para forçar retry. O runner não retoma automaticamente uma intenção de chamada ambígua. Preserve todos os worktrees até revisão.

Orçamento: maxCalls limita novos despachos; maxMinutes limita a duração e timeout por sessão; maxTokens usa input+output observados do provedor (cache é subconjunto, não somado). Pode exceder durante chamadas já em andamento; não é teto de cobrança rígido. Se uso não for observado ou ultrapassar o limite, bloqueie novos despachos. Nenhum custo real foi medido. Driver Codex usa exec JSONL, parâmetros de sandbox workspace-write somente em DEV, read-only nos gates, sem bypass; configuração do usuário não é carregada. Validação com provider simulado, não comprova segurança do ambiente instalado.

## Depois do run
Inspecione forge/<run>/integration e evidências. Faça merge/PR somente com revisão humana. Nunca auto-merge em main, push, deploy, produção ou expansão de permissões. O MCP forge_status mostra estado resumido e contadores de execução, sem transcript, IDs de sessão nem manifestos. Estado local e Git são inputs confiáveis administrados pelo operador; não são ACL multiusuário.


## Prontidão para uso cotidiano — não é deploy de produção (2027-01-02)

O Forge Squad é uma ferramenta local de engenharia. Pode ser incorporado à branch principal como prévia testada, sem virar serviço hospedado, componente do aplicativo, container obrigatório ou dependência do runtime de produção. O aceite do PR não equivale a homologar provedores reais. A autorização do operador para um merge de revisão do repositório não autoriza o runner a fazer merge remoto, deploy ou iniciar chamadas pagas.

Baseline de código: `5a5632c749895fbefb7dff1dcdc059c8869c1251` (0.3.0-preview.3); merge do PR #1: `7d41ca0d5e1992eddf013d0152151478b24cec9a`. Evidência [CI](https://github.com/jhonnyxjj/forge-squad/actions/runs/53320215336): 25 testes por ambiente, 8/8 jobs (Windows/Linux/macOS Intel e ARM, Node 22/24). Testes de provider são simulados; [piloto DevPilot](https://github.com/jhonnyxjj/whatsApp-assistant/pull/3) também. O aceite operacional abaixo é adicional e está pendente.

| Gate | Verificação | Evidência mínima | Estado inicial |
|---|---|---|---|
| F0 | Instalação e ambiente local em PC Windows e MacBook real (identificar CPU/OS), Git, Node compatível e checkout limpo | versões, SHA, npm test, doctor e npm run bench:context; nenhuma credencial em logs | Pendente no hardware do operador |
| F1 | Codex CLI real em repo descartável, sessão DEV/QA/REVIEW distintas, whitelists de comandos e ownership, gates no SHA candidato e aprovação explícita | IDs de sessão sanitizados e distintos, comandos/exit codes, hashes, diff e uso observado; QA/REVIEW sem gravação | Pendente |
| F2 | Falhas reais/controladas: interrupção, timeout, orçamento esgotado, dispatch incerto, drift, sessão duplicada, comandos de preparação fora de escopo; retomada só de checkpoint conhecido | nenhum dispatch duplicado ou pago após bloqueio; preservação de journal/worktrees; comandos negativos e prova de retomada | Pendente |
| F3 | Isolamento e capacidade: começar com uma tarefa; depois duas independentes, nenhuma sobreposição de ownership; teste de dados sintéticos distintos por tarefa/papel; tentativa de acesso indevido tratada como falha | evidência negativa de vazamento, estado consistente, CPU/RAM/tempo e SHA; não presumir sandbox como fronteira absoluta | Pendente |
| F4 | Compatibilidade de provedores desejados separadamente: Codex live primeiro; Octo e Claude apenas após driver/contratos, sandbox e telemetria validados | teste real autorizado por provedor, uso/IDs/retomada; provedor não disponível = BLOCKED; nenhum fallback silencioso | Pendente |
| F5 | Custo e eficiência: comparar mesma tarefa/critério em sessão direta vs Forge Session First, com mesmo modelo e configuração, repetições e cache registrado | input/output/cache, chamadas, duração, custo observado quando disponível, qualidade/testes e variabilidade; sem extrapolar benchmark de bytes | Pendente |
| F6 | Piloto real de desenvolvimento no WhatsApp Assistant, em branch e worktrees descartáveis, tarefa pequena a partir de baseline auditada | todos os checks do piloto, gate integrado, review humano, branch origem intacta; nenhum acesso WhatsApp ou ambiente de produção | Pendente |

Antes de F1/F4/F5/F6, o operador precisa aprovar escopo, modelo/provedor, limite de chamadas, tempo e tokens, eventual custo, comandos e isolamento. Começar com maxWorkers=1, manifesto com escopo exato e `--step`; reavaliar recursos antes de autorizar paralelismo. O orçamento de tokens observado entre despachos não é um teto de cobrança. Não copiar .env/credenciais para worktrees, não usar dados reais no piloto. Se qualquer gate falhar, registrar FAIL ou BLOCKED, preservar evidência/checkpoint e corrigir em branch dedicada antes de repetir; nunca descartar estado ou repetir chamadas ambíguas.

Registrar por execução: data/hora, host e versões, SHA, IDs de tarefas, manifesto sanitizado, resultado PASS/FAIL/BLOCKED, comandos e códigos de saída, contagem de sessões/chamadas, uso/custo medido ou indisponível, hashes antes/depois, riscos e próximos passos. Só declarar o Forge pronto para o uso cotidiano no escopo/provedores efetivamente aprovados; nenhum requisito de implantar o Forge em produção.
