---
name: git-flow
description: >
  Abre o trabalho a partir da main atualizada e entrega com PR para a main.
  Use ao começar uma feature, criar branch, commitar ou abrir PR. Branch e commit
  seguem Conventional Commits. Slash command: /git-flow.
---

# Git flow

As regras de nome, commit e PR estão na seção Git do `AGENTS.md`. Não invente outro formato.

## Abrir o trabalho

No repositório que vai mudar (`api/` ou `frontend/`):

1. Se a árvore tiver alteração local, pare e pergunte. Não misture isso na branch nova.
2. `git fetch origin`
3. `git checkout main`
4. `git pull --ff-only origin main`
5. `git checkout -b <tipo>/<assunto-em-kebab>`

Não commite em `main`.

## Entregar

1. Confirme que o code review da skill `requesting-code-review` não tem achado critical ou important aberto.
2. Commits Conventional Commits, uma mudança coerente por commit. Assunto e cada linha do corpo com no máximo 100 caracteres. Não use `--no-verify`.
3. `git push -u origin HEAD`
4. `gh pr create --base main`. Título igual ao commit principal. Corpo com `## Summary` e `## Test plan`.
5. Se os dois repositórios mudaram, abra os dois PRs e coloque o link do outro no summary.

A skill `finishing-a-development-branch` do Superpowers oferece merge local, manter a branch ou descartar. Aqui a entrega é o PR para `main`, salvo pedido explícito do usuário.
