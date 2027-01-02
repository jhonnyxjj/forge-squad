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
