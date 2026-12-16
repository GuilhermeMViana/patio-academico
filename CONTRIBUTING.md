# Contribuir com o Pátio

## Preparar o clone

Use a versão de Node indicada em `.nvmrc`. Ative os hooks em cada clone para validar a primeira linha da mensagem e evitar pushes diretos para as branches permanentes.

```sh
npm ci
git config --local core.hooksPath .githooks
git fetch origin --prune
git switch dev
git pull --ff-only origin dev
git switch -c feature/filtro-de-turmas
```

## Escolher as branches

| Trabalho | Origem | Destino do pull request |
| --- | --- | --- |
| Funcionalidade, correção ou manutenção | Crie `feature/*`, `fix/*`, `docs/*`, `chore/*`, `refactor/*`, `test/*`, `ci/*`, `build/*`, `perf/*` ou `style/*` a partir de `dev` | `dev` |
| Promoção da versão integrada | `dev` | `main` |
| Estabilização opcional | Crie `release/1.2.0` ou `release/v1.2.0` a partir de `dev` | `main` |
| Correção urgente | Crie `hotfix/descricao-curta` a partir de `main` | `main` |
| Sincronização após release ou hotfix | `main` ou a branch do hotfix | `dev` |

A `main` é a referência estável e a branch padrão. A `dev` reúne o trabalho em integração. Para os nomes descritivos use letras minúsculas sem acentos, números e hífens. Abra as branches temporárias quando houver uma entrega e remova-as após a integração. Preserve `main` e `dev`.

## Escrever commits

Use `tipo(escopo): descrição`. O escopo é opcional. Para uma mudança incompatível, acrescente `!` antes dos dois-pontos e explique a migração no corpo do commit.

| Tipo | Exemplo |
| --- | --- |
| Funcionalidade | `feat(turmas): filtra turmas por turno` |
| Correção | `fix(matriculas): valida vagas na reativação` |
| Teste | `test(eventos): cobre reentrega após reinício` |
| Documentação | `docs: explica como iniciar o OrbStack` |
| Mudança incompatível | `feat(api)!: exige semestre no cadastro de turma` |

Os demais tipos aceitos são `build`, `chore`, `ci`, `perf`, `refactor`, `revert` e `style`. Use uma mensagem por mudança lógica. O título do pull request segue a mesma convenção.

## Validar e integrar

```sh
npm run format:check
npm run verify
git diff --check
git add -p
git commit -m "feat(turmas): filtra turmas por turno"
git push -u origin HEAD
gh pr create --base dev --title "feat(turmas): filtra turmas por turno"
```

O hook `commit-msg` valida o título de cada commit. O hook `pre-push` recusa atualizações e exclusões diretas de `main` e `dev` já existentes em `origin`. Esses controles locais antecipam as verificações do servidor.

O GitHub protege `main` e `dev`, inclusive para administradores. Para integrar uma alteração, abra um pull request, mantenha a branch atualizada com o destino e aguarde o sucesso do check `verify`. A aprovação de outra pessoa é opcional. Push direto, push forçado e exclusão das duas branches estão bloqueados, mesmo sem os hooks.

O [workflow de entrega](.github/workflows/entrega.yml) confere o fluxo das branches, o título do pull request e as mensagens dos commits sem merge. Ele executa a compilação, os testes e uma implantação descartável. Para revisar o histórico local, use `node .github/scripts/conventions.mjs --history`.

Para integrar uma branch curta em `dev`, prefira *squash* com o título do pull request. Para promover `dev` a `main` e sincronizar as duas branches, use um *merge commit* para preservar a ancestralidade. Se fizer um merge local, informe um título convencional, por exemplo `chore(release): integra a versão 1.2.0`.

Uma tag `vX.Y.Z` em um commit aprovado da `main` aciona a publicação da imagem. Confira antes os [pré-requisitos do deploy](docs/deploy.md#integração-e-entrega-contínuas). O deploy depende de configuração explícita do ambiente de produção.
