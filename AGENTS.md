# Instruções para agentes

## Leitura e pesquisa de arquivos

- Sempre que for ler ou pesquisar qualquer arquivo do projeto, utilize o CodeGraph primeiro (ferramentas `codegraph_explore` / `codegraph_node` ou os comandos `codegraph explore` / `codegraph node`).
- Se o arquivo não for encontrado pelo CodeGraph, execute `codegraph index` na raiz do projeto para reconstruir o índice do zero e tente novamente.
- Somente se, mesmo após reconstruir o índice, o arquivo continuar não encontrado, pesquise e leia o arquivo normalmente.

## Fluxo de uma feature

Siga esta ordem. Uma etapa só começa quando a anterior terminou.

1. Atualize `main` e crie a branch com a skill `git-flow`.
2. Escreva o plano e pare até o usuário aprovar. O plano inclui a estratégia do agente `qa`.
3. Implemente com a skill `test-driven-development` do plugin Superpowers.
4. Rode a verificação da seção Testes.
5. Peça code review com a skill `requesting-code-review` do Superpowers.
6. Faça os commits e abra o PR para `main` com a skill `git-flow`.

Se o usuário pedir explicitamente para pular uma etapa, pule só essa etapa.

## Plano

Antes de criar ou editar código de produção ou de teste, entre em plan mode (`/plan`) e use a skill `writing-plans` do Superpowers. O plano fica em `docs/superpowers/plans/`. Não edite mais nada enquanto o plano não for aprovado.

O plano inclui a estratégia produzida pelo agente `qa` (skill `qa-strategy`). Sem essa estratégia, o plano não está pronto para aprovação.

## TDD

Toda feature e todo bugfix seguem a skill `test-driven-development` do Superpowers: teste que falha, falha observada, código mínimo, suíte verde. Código de produção escrito antes do teste que falha é apagado e refeito a partir do teste.

## QA

A estratégia de testes é do agente `qa`, não de quem implementa. Dispare esse agente durante o plano. Ele não implementa a feature.

## Testes

- Unidade: `yarn test`. Arquivos `*.spec.ts`.
- Cobertura: `yarn test:coverage`. O mínimo é 90% de statements, branches, functions e lines. O Jest já aplica esse piso em `coverageThreshold`. Não baixe o piso.
- Rotas novas ou alteradas: teste de integração em `test/presentation/controllers/<recurso>/*.e2e-spec.ts`, no formato dos specs de controller já existentes. Comando: `yarn test:e2e`.
- Antes do PR: `yarn test:all` e `yarn test:coverage`.

## Code review

Depois da implementação e antes do PR, use a skill `requesting-code-review` do Superpowers, com um subagente que não viu a sessão de implementação. Achado critical ou important bloqueia o PR até ser corrigido.

## Git

- Não commite em `main`.
- A branch sai de `origin/main` atualizada. Nome: `<tipo>/<assunto-em-kebab>`. O tipo é o mesmo do commit: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `perf`, `ci`, `build`, `revert`.
- Commit no formato Conventional Commits. Assunto e cada linha do corpo com no máximo 100 caracteres. O commitlint rejeita o resto. Não use `--no-verify`.
- O PR aponta para `main`. Título no mesmo formato do commit. Corpo com `## Summary` e `## Test plan`.
- Mudança nos dois repositórios: um PR em cada um, com o link do outro no summary. Se o frontend depende de campo novo da API, o PR da API mergeia primeiro.
- Worktree do Superpowers, se for usada, continua saindo de `origin/main` atualizada, com o nome de branch acima. A entrega é o PR para `main`.
