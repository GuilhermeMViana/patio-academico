# Pátio · Checklist de funcionalidades e aceitação

FIAP MBA · Software Engineering Development · Trabalho 2 · Slide 2

Revisão de 16/12/2026 do [commit ad05887](https://github.com/GuilhermeMViana/patio-academico/commit/ad05887f8897a5fdcd437d008d56282934a040ff) em [GuilhermeMViana/patio-academico](https://github.com/GuilhermeMViana/patio-academico). As caixas marcadas registram os resultados desta versão. Para repetir a avaliação, use uma cópia com a base de demonstração isolada.

O slide 2 distribui 10,0 pontos entre nove critérios. Os pesos indicam a pontuação possível. A nota cabe ao professor.

| Critério | Peso | Resultado observado |
| --- | ---: | --- |
| [01 · Quatro microsserviços com CRUD](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/shared/routes.ts) | 2,0 | 5 operações por serviço, 20 no total. |
| [02 · Testes unitários, de integração e de UI](https://github.com/GuilhermeMViana/patio-academico/tree/ad05887f8897a5fdcd437d008d56282934a040ff/tests) | 1,0 | 19 passaram nas três suítes. |
| [03 · Banco de dados](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/services/repository.ts) | 1,0 | 5 volumes e dados preservados após reinício. |
| [04 · Deploy via Docker](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/compose.yaml) | 1,0 | 7 contêineres saudáveis no OrbStack. |
| [05 · API síncrona com Swagger](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/gateway/server.ts) | 1,0 | 22 operações documentadas no OpenAPI. |
| [06 · Eventos assíncronos](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/events/queue.ts) | 1,0 | Entrega recuperada após a interrupção. |
| [07 · Front-end](https://github.com/GuilhermeMViana/patio-academico/tree/ad05887f8897a5fdcd437d008d56282934a040ff/web/src) | 2,0 | Painel, formulários e navegação no celular. |
| [08 · Integração por webhook](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/events/server.ts) | 0,5 | 14 IDs distintos no receptor HTTP local. |
| [09 · Pipeline de CI/CD](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/.github/workflows/entrega.yml) | 0,5 | Verificação e deploy de teste aprovados. |
| **Total possível** | **10,0** | **9 critérios com evidência** |

## Como repetir a verificação

Com a versão do Node indicada em `.nvmrc`, rode `npm ci`, `npm run format:check` e `npm run verify`. Para o ensaio com Docker, use uma cópia limpa, uma porta livre e o receptor local padrão. Não use dados reais. A carga de exemplo pressupõe volumes novos.

```sh
export PATIO_PORT=18420 PATIO_IMAGE=patio:aceitacao
docker compose -p patio-aceitacao build gateway
docker compose -p patio-aceitacao up -d --no-build --wait
docker compose -p patio-aceitacao run --rm seed
docker compose -p patio-aceitacao ps
GATEWAY_URL=http://127.0.0.1:18420 npm run smoke -- --demo
```

Abra o [painel local](http://127.0.0.1:18420/) e o [Swagger](http://127.0.0.1:18420/docs/). A carga inicial deve exibir 64 alunos, 5 cursos, 8 turmas e 84 matrículas. Para encerrar e conservar os dados, execute `docker compose -p patio-aceitacao down`.

## 01 · Quatro microsserviços com CRUD · 2,0 pontos

Repita em cada serviço. Crie (201), liste e consulte por ID (200), edite (200), exclua (204) e consulte de novo (404). Cada serviço vale 0,5 ponto.

- [x] **[Alunos](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/services/alunos/rules.ts)** — Crie um aluno, edite o nome e busque pelo RA. Um RA ou e-mail repetido deve ser recusado. Exclua o aluno depois de remover os vínculos.
- [x] **[Cursos](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/services/cursos/rules.ts)** — Cadastre um curso de 40 horas e altere a carga horária. Com uma turma vinculada, a exclusão deve retornar 409. Sem vínculo, deve retornar 204.
- [x] **[Turmas](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/services/turmas/rules.ts)** — Abra uma turma para um curso válido, altere o turno e confira os dados. Bloqueie a exclusão enquanto houver matrículas. Remova os vínculos e exclua a turma.
- [x] **[Matrículas](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/services/matriculas/rules.ts)** — Matricule um aluno, consulte o registro e altere a situação. Recuse duplicidade e turma lotada. Após excluir, a consulta por ID deve retornar 404.

## 02 · Testes unitários, de integração e de UI · 1,0 ponto

- [x] **[Unitários](https://github.com/GuilhermeMViana/patio-academico/tree/ad05887f8897a5fdcd437d008d56282934a040ff/tests/unit)** — Execute npm run test:unit. Os 10 testes devem passar, incluindo unicidade, vagas, transação, reentrega e deduplicação.
- [x] **[Integração](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/tests/integration/patio.test.ts)** — Execute npm run test:integration. Os 5 testes devem passar. Duas solicitações simultâneas pela última vaga devem gerar apenas uma matrícula ativa.
- [x] **[Interface](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/tests/ui/patio.spec.ts)** — Após o build, execute npm run test:ui. Os 4 testes devem passar no navegador, cobrindo painel, cadastro, celular e Swagger.

## 03 · Banco de dados · 1,0 ponto

- [x] **[Persistência](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/shared/database.ts)** — Salve uma matrícula, reinicie o serviço e busque o mesmo ID. Os dados devem permanecer. Confira os quatro bancos SQLite de negócio e o banco de eventos.

## 04 · Deploy via Docker · 1,0 ponto

- [x] **[Execução no OrbStack](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/compose.yaml)** — Compile a imagem e suba o Compose. Os 7 contêineres devem ficar saudáveis e /ready deve retornar 200. Com a carga de exemplo, o teste smoke deve passar.

## 05 · API síncrona com Swagger · 1,0 ponto

- [x] **[Contrato e referências](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/gateway/server.ts)** — Abra /docs/ e confira as 20 operações de cadastro, mais painel e atividades. Consulte as matrículas. Uma tentativa com aluno ou turma inexistente deve retornar 409.

## 06 · Eventos assíncronos · 1,0 ponto

- [x] **[Entrega após falha](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/tests/integration/patio.test.ts#L129)** — Em uma pilha de teste, pare eventos, grave uma matrícula e reinicie o serviço de matrículas. Reative eventos e confira a entrega pendente pelo ID, sem duplicação.

Na pilha de teste, a indisponibilidade do consumidor mudou `/ready` para HTTP 503. O cadastro continuou disponível. Após a retomada, `/ready` voltou a HTTP 200 e os eventos de criação e edição foram entregues.

## 07 · Front-end · 2,0 pontos

- [x] **[Painel e celular](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/tests/ui/patio.spec.ts)** — Localize uma aluna pelo RA e altere o gráfico para três meses. Em uma tela de 390 px, abra o menu e cadastre uma matrícula sem rolagem horizontal.
- [x] **[Última vaga](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/web/src/Dialogs.tsx)** — Abra a turma API-01 com uma vaga. Matricule Marina e tente matricular Camila. A tentativa deve falhar até trancar a matrícula de Marina. Repita e confirme uma ativa e uma trancada.

## 08 · Integração por webhook · 0,5 ponto

- [x] **[Confirmação HTTP](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/src/events/server.ts)** — Em Atividades, expanda o evento e confira o estado Entregue. Compare o ID com o recebido pelo receptor. Os 14 eventos do ensaio tiveram recibos distintos.

O receptor local recebeu POSTs HTTP reais. Teams é um exemplo no slide 2 e não foi usado. Os 14 IDs foram verificados no ensaio CRUD sobre uma base vazia, antes de carregar os dados de demonstração.

## 09 · Pipeline de CI/CD · 0,5 ponto

- [x] **[Integração e entrega](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/.github/workflows/entrega.yml)** — Confira o job verify em main e dev. Ele deve validar convenções, compilar, testar e subir uma pilha Docker temporária com dados de exemplo e teste smoke.

Execuções manuais do GitHub Actions no mesmo commit em [main](https://github.com/GuilhermeMViana/patio-academico/actions/runs/49836109094) e [dev](https://github.com/GuilhermeMViana/patio-academico/actions/runs/49836125923). A publicação no GHCR depende de uma tag de versão. O deploy em produção exige configuração adicional. Essas duas etapas não foram executadas.

## Controles do repositório

O GitHub exige pull request, branch atualizada e sucesso do check verify nas duas branches, inclusive para administradores. Push direto, push forçado e exclusão estão bloqueados. A regra permite a integração sem aprovação de outra pessoa.

O clone público via HTTPS foi verificado sem credenciais. O script de convenções aceitou localmente o fluxo de documentação para `dev`, de `dev` para `main` e de sincronização de `main` para `dev`. Ele recusou uma funcionalidade diretamente para `main` e um título sem Conventional Commits. As proteções foram consultadas pela API do GitHub, sem tentativa de push nas branches protegidas.

## Preparação da entrega acadêmica

Confirme estes itens fora da soma do slide 2. O [roteiro do projeto](https://github.com/GuilhermeMViana/patio-academico/blob/ad05887f8897a5fdcd437d008d56282934a040ff/docs/demonstracao.md) sugere uma apresentação de cinco minutos.

- [ ] **Equipe** — Preencher os nomes dos integrantes no slide 1.
- [ ] **Solução** — Substituir o exemplo do slide 3 pela matriz do Pátio e incluir o link do GitHub.
- [ ] **Demonstração** — Testar câmera e microfone, gravar a demonstração e conferir o acesso ao link no slide 4.
