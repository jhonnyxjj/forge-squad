# Forge Squad no macOS (Intel e Apple Silicon)

O Forge Core, CLI e servidor MCP local são executados em Node.js e Git — não requerem Docker, Octo, chaves de API ou serviços pagos para os testes da prévia 0.3. O pipeline testa explicitamente macOS 15 Intel (`macos-15-intel`, Node x64) e macOS 15 Apple Silicon (`macos-15`, Node arm64), cada um com Node 22 e 24. A arquitetura do processo é verificada antes dos testes. Esses runners não substituem o teste no MacBook físico.

## MacBook Pro Intel (inclusive 2019)
Verifique primeiro o macOS e a arquitetura, no Terminal:

```sh
sw_vers
uname -m
git --version
node --version
node -p "process.platform + ' ' + process.arch"
```

Em Intel, espere `x86_64` no uname e `darwin x64` no Node. Recomenda-se Node 22 ou 24 LTS nativo; o binário oficial Node 24 para macOS exige macOS 13.5 ou superior. Para uma versão anterior do macOS, confirme o suporte oficial antes de instalar; preferir um sistema atualizado e suportado. Os MacBook Pro 2019 constam da lista de compatibilidade do macOS Sequoia. Não presuma que toda versão mais recente do macOS é compatível com todo modelo de 2019.

Instale o [Node.js oficial](https://nodejs.org/en/download) para Intel (ou Apple Silicon no M1+). Se Git não estiver disponível, use `xcode-select --install` e conclua a instalação solicitada pelo macOS.

## Validar a branch de prévia
Em um clone novo ou checkout limpo (preserve worktrees e alterações existentes):

```sh
git clone -b feat/forge-0.3-mcp-foundation https://github.com/jhonnyxjj/forge-squad.git
cd forge-squad
npm ci --ignore-scripts
npm test
npm run bench:context
node bin/forge.mjs --version
```

Não é necessário instalar globalmente nem usar sudo. Para configurar o MCP em um projeto que já tem `.forge/`, consulte [MCP](MCP.md); informe caminhos absolutos reais. Não reinstale o kit ou sobrescreva estado existente. Configurar Codex/Claude ou Octo/live é uma etapa distinta, exige o engine compatible, autorização e medição. 

## Motores futuros e Docker
- O [Octo](https://github.com/lucasmarujo/octo) publica um bundle universal macOS; o workflow upstream monta e verifica as slices x86_64/arm64. Isso não prova a integração Forge+Octo no seu Mac. Use somente os pacotes oficiais adequados, verifique assinatura/notarização e nunca desative Gatekeeper.
- O [Codex CLI](https://github.com/openai/codex/releases) publica artefatos macOS x86_64. Validar a versão instalada e autenticação de forma separada antes do piloto.
- Docker Desktop é opcional para projetos alvo. Se precisar, escolha a versão [Mac with Intel chip](https://docs.docker.com/desktop/setup/install/mac-install/) e confirme suporte ao seu macOS; não force imagens arm64 ou emulação quando a arquitetura nativa for suficiente. O pilote de containers no macOS Intel ainda será testado separadamente.
- Para o runtime futuro, manter a execução e detecção de binários multiplataforma, sem caminhos fixos de Homebrew, sem dependência obrigatória de executáveis ARM e sem ativar vários agentes ou Docker sem orçamento de recursos/autorização. Não acessar credenciais de produção.

Referências: [Apple — modelos Sequoia](https://support.apple.com/pt-br/120282), [Node.js 22 → 24](https://nodejs.org/en/blog/migrations/v22-to-v24), [GitHub hosted runners](https://docs.github.com/en/actions/reference/runners/github-hosted-runners), [workflow Octo](https://github.com/lucasmarujo/octo/blob/main/.github/workflows/ci.yml).
