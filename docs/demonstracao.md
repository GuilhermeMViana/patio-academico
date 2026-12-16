# Trabalho 2 · Guia de demonstração

**Pátio** é um aplicativo para uma secretaria acadêmica. A demonstração acompanha a abertura de uma turma com uma vaga e a tentativa de ocupá-la duas vezes.

## Matriz de avaliação

A rubrica vem do slide 2 de “AOJ – SW ENG DEV – TRABALHO 2”. O slide 3 mostra um exemplo com um subconjunto dos itens. O projeto segue o tema de alunos e contempla o conjunto completo. A soma indica os pontos possíveis. A avaliação cabe ao professor.

| Critério | Pontos possíveis | Evidência |
| --- | ---: | --- |
| Quatro microsserviços com CRUD | 2,0 | Alunos, Cursos, Turmas e Matrículas em [serviços](../src/services), cada um com lista, detalhe, criação, edição e exclusão. |
| Testes unitários, integração e UI | 1,0 | [Suítes](../tests) e `npm run verify`. |
| Banco de dados | 1,0 | Um SQLite por serviço de negócio e outro para a inbox. Ver [persistência](../src/services/repository.ts). |
| Deploy Docker | 1,0 | [Dockerfile](../Dockerfile), [Compose](../compose.yaml), saúde e persistência. Mostrar a pilha com `docker compose ps` quando executada. |
| API síncrona e Swagger | 1,0 | [Swagger UI](http://127.0.0.1:8080/docs/) e validação de referências via HTTP. |
| Eventos assíncronos | 1,0 | [Outbox e consumidor](../src/events), recuperação após queda e deduplicação. |
| Front-end | 2,0 | [Painel](http://127.0.0.1:8080/), gráficos, formulários, busca, filtros e modo celular. |
| Webhook | 0,5 | POST para um receptor HTTP independente. Atividades mostra tentativas e confirmação. |
| Pipeline CI/CD | 0,5 | [Workflow](../.github/workflows/entrega.yml), publicação no GHCR e [deploy](../deploy/release.sh). |
| **Total possível** | **10,0** | |

## Roteiro de aproximadamente cinco minutos

| Tempo | Faça na tela | Explique |
| --- | --- | --- |
| 0:00–0:35 | Mostre a visão geral e alterne o gráfico entre 3 e 6 meses. | A secretaria acompanha entradas por mês e situação atual. Os números vêm das quatro APIs. |
| 0:35–1:20 | Em **Cursos**, crie “Arquitetura de APIs” com 40 horas. Em **Turmas**, crie **API-01** com uma vaga, vinculada ao novo curso. | O serviço de turmas consulta o cadastro de cursos. Cada serviço tem seu banco. |
| 1:20–2:00 | Em **Alunos**, cadastre “Marina Teste”, RA **DEMO-01**, e-mail **marina@example.org**. Abra **Nova matrícula**, selecione Marina e API-01 e salve como Ativa. | A API consulta aluno e turma e verifica a vaga antes de confirmar. |
| 2:00–2:40 | Tente matricular outro aluno na mesma turma. Mostre a recusa. Edite a matrícula de Marina para Trancada e repita o segundo cadastro. | Uma matrícula trancada libera a vaga. A regra vale mesmo se duas solicitações chegarem juntas. |
| 2:40–3:20 | Em **Atividades**, expanda uma referência e mostre a correlação e o status Entregue. Em Node, abra o [receptor local](http://127.0.0.1:8086/recebimentos). | O evento foi gravado junto com a matrícula. Outro processo entregou a mensagem e recebeu a confirmação HTTP. |
| 3:20–4:05 | No Swagger, execute `GET /api/v1/matriculas`. Em seguida tente excluir o curso com a turma vinculada. | Mostre o contrato da API e a proteção dos vínculos. Para limpar os exemplos, exclua as duas matrículas, a turma, o curso e a aluna. |
| 4:05–5:00 | Mostre os resultados de `npm run verify`, o diagrama, o Compose e o workflow. | Relacione a pirâmide de testes à publicação da imagem e à prontidão. Distinga os testes locais dos jobs efetivamente executados no GitHub. |

## Demonstração opcional de falha

Em uma pilha Docker de demonstração, pare apenas o consumidor com `docker compose stop eventos`. Crie um aluno pela API ou pela interface. O cadastro ainda deve funcionar. Reinicie com `docker compose start eventos` e atualize Atividades. A entrega aparecerá quando o despachante repetir o envio.

Sem Docker, rode `npm run test:integration` e mostre o caso “outbox sobrevive à indisponibilidade”. Ele derruba e reabre o processo lógico de Alunos, recupera o evento do disco e compara o ID com o recebido pelo webhook.

Para a apresentação indicada no slide 4, use os nomes reais da equipe e o link da gravação feita pelo grupo. Antes de gravar, confira câmera, áudio e se os exemplos estão visíveis. Evite mostrar segredos, URLs privadas ou dados pessoais.
