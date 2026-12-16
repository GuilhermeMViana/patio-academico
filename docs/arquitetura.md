# Como uma matrícula percorre o Pátio

A secretaria precisa saber na hora se há vaga. O recebimento de uma notificação pode esperar. Essa diferença define onde usar chamadas síncronas e onde persistir eventos.

## Serviços e dados

```mermaid
flowchart LR
  U["Secretaria · React"] -->|HTTPS ou loopback| G["API Gateway · Swagger"]
  G --> A["Alunos"]
  G --> C["Cursos"]
  G --> T["Turmas"]
  G --> M["Matrículas"]
  G -->|Atividades| E["Eventos"]
  M -->|HTTP| A
  M -->|HTTP| T
  T -->|HTTP| C
  A --> DA[("SQLite alunos + outbox")]
  C --> DC[("SQLite cursos + outbox")]
  T --> DT[("SQLite turmas + outbox")]
  M --> DM[("SQLite matrículas + outbox")]
  DA -.->|Despachante| E
  DC -.->|Despachante| E
  DT -.->|Despachante| E
  DM -.->|Despachante| E
  E --> DE[("SQLite eventos + inbox")]
  E -.->|POST| W["Receptor local ou webhook externo"]
```

Cada processo de negócio oferece `GET` de lista e detalhe, `POST`, `PUT` integral e `DELETE` sob `/api/v1`. A figura destaca as chamadas de criação. Nas exclusões, o serviço de origem consulta os vínculos dependentes pela API.

| Serviço | Rota | Invariantes |
| --- | --- | --- |
| Alunos | `/alunos` | RA e e-mail únicos após normalização. Qualquer matrícula bloqueia a exclusão. |
| Cursos | `/cursos` | Nome único, carga horária positiva. Uma turma vinculada bloqueia a exclusão. |
| Turmas | `/turmas` | Código único, semestre e curso válidos. A capacidade não pode ficar abaixo da ocupação. Uma turma com matrículas não troca de curso. |
| Matrículas | `/matriculas` | Um vínculo por aluno e turma. Apenas a situação Ativa consome vaga. A reativação verifica disponibilidade. |

A rubrica deixa o tema em aberto. Adotamos o exemplo de alunos do slide 3. Situações, capacidade, bloqueios de exclusão e formatos dos campos são decisões deste projeto. Um trancamento preserva o histórico e permite ocupar a vaga com outro aluno.

## Contratos e fronteiras do código

O monorepositório usa TypeScript, Fastify, Zod, Node.js e React. Uma imagem contém os executáveis. A variável `SERVICE` seleciona o processo, que pode reiniciar sem reiniciar os demais. O gateway serve a SPA e publica o contrato OpenAPI a partir dos mesmos esquemas que validam entradas e respostas.

1. [O adaptador HTTP](../src/shared/routes.ts) recebe e valida o comando. O código de resposta diferencia entrada inválida (400), ausência (404), violação de regra (409) e dependência indisponível (503).
2. [O caso de uso](../src/services/application.ts) controla a sequência. As regras por serviço recebem as [portas](../src/services/ports.ts) que descrevem as operações de persistência e consulta. Os testes podem trocar o diretório HTTP por um objeto em memória.
3. [O repositório](../src/services/repository.ts) usa tabelas tipadas, restrições de unicidade, parâmetros SQL e transações. Cada serviço abre somente o seu arquivo SQLite.
4. Para a consulta do painel, o gateway pede os quatro conjuntos em paralelo e os entrega em `GET /api/v1/painel`. A interface resolve os identificadores com mapas em memória. Essa composição evita leituras diretas entre bancos.

## Exemplo de escrita e recuperação

```mermaid
sequenceDiagram
  participant U as Secretaria
  participant G as Gateway
  participant M as Matrículas
  participant A as Alunos
  participant T as Turmas
  participant D as SQLite de Matrículas
  participant E as Eventos
  participant R as Receptor
  U->>G: POST /api/v1/matriculas
  G->>M: Comando com X-Correlation-Id
  par Verificar o aluno
    M->>A: GET /alunos por ID
    A-->>M: Aluno
  and Conferir a capacidade
    M->>T: GET /turmas por ID
    T-->>M: Turma e vagas
  end
  M->>M: Conferir duplicidade e ocupação
  alt Sem vaga ou vínculo duplicado
    M-->>G: 409
    G-->>U: Motivo da recusa
  else Vínculo permitido
    M->>D: Gravar matrícula e evento na mesma transação
    D-->>M: Commit
    M-->>G: 201 e ID
    G-->>U: Cadastro confirmado
    M--)E: Despachante entrega evento persistido
    E->>E: Inserir por ID único na inbox
    E-->>M: 204
    E--)R: Webhook com Idempotency-Key
    R-->>E: 2xx
  end
```

- **Entrega assíncrona.** Cada serviço tem uma fila persistente na própria base. O processo despacha por HTTP em segundo plano. O pedido do usuário termina sem aguardar o serviço de eventos ou o webhook. A fila continua disponível após reinício. Não há broker externo.
- **Falha na gravação.** A transação é revertida por inteiro. Há um teste que força uma colisão de ID na outbox e confere que o aluno também não foi gravado.
- **Consumidor indisponível.** O despachante aguarda 1, 2, 4 segundos e assim por diante até o intervalo máximo de 60 segundos. Continua tentando até receber confirmação. O mesmo evento pode chegar mais de uma vez. A inbox ignora IDs já gravados.
- **Webhook indisponível.** A entrega tem limite de oito tentativas por evento. O status final fica visível na tela de Atividades. O receptor externo deve deduplicar pelo ID, pois pode ter processado um POST cuja resposta se perdeu. O histórico interno e a entrega externa têm estados independentes.

## Observabilidade

Cada requisição recebe ou preserva `X-Correlation-Id`. Ele segue para as dependências, para o evento e para o webhook. Em **Atividades**, abra a referência da linha para ver os identificadores. Busque o mesmo valor em `reqId` nos logs JSON. Os processos registram rota, método, tempo e status. `/metrics` expõe contagem de requisições, erros de servidor e soma de durações em formato de texto para Prometheus.

`/health` indica que um processo responde. `/ready` no gateway consulta os quatro serviços e o consumidor. Uma falha do consumidor pode deixar a pilha sem prontidão mesmo quando a gravação de matrículas continua funcional. O receptor do webhook não bloqueia a prontidão.

## Limites de operação

- O gateway serializa mutações para reduzir corridas entre vínculos e exclusões. Cada serviço também mantém sua fila local. O cenário suportado tem uma instância por serviço, acesso exclusivamente pelo gateway e armazenamento local. Um timeout pode deixar o resultado de um comando incerto. Consulte a API antes de repetir.
- O trabalho grava um agregado por vez. Não se exige uma transação distribuída. Para replicar o gateway ou atender vários escritores, seria preciso coordenar reservas e exclusões entre serviços, por exemplo com uma saga, comandos idempotentes e compensação.
- SQLite em WAL, varreduras de cadastros e paginação na interface atendem à escala da demonstração. Para crescer, priorize consultas filtradas e paginadas na origem, índices por vínculo, uma projeção para relatórios, retenção de eventos e bancos independentes com backup gerenciado.
- O acesso padrão é local. A senha opcional é única para a secretaria. Uma implantação institucional exige TLS, identidade por usuário, autorização, política de retenção e auditoria individual. Use dados fictícios nesta versão.

## Relação com as aulas

Os números são as páginas dos PDFs fornecidos, contando a capa. A tabela identifica quais conceitos orientaram as escolhas.

| Material de André Pontes Sampaio, FIAP | Aplicação |
| --- | --- |
| Aulas 3 e 4, pp. 11–20 | Decomposição por subdomínio, arquitetura hexagonal, requisição e resposta, mensagens e configuração externa |
| Aulas 3 e 4, pp. 25–37 | Banco por serviço, composição de consultas e fronteiras de consistência. A saga fica como opção de evolução. |
| Aulas 3 e 4, pp. 58–65 | Descoberta por DNS do Compose, API Gateway e distribuição de imagem |
| Aulas 5 e 6, pp. 8–16 | Integração e entrega contínuas, composição da interface no cliente |
| Aulas 5 e 6, pp. 30–36 e 43–52 | Pirâmide de testes, logs, métricas, saúde e identificação de transações distribuídas |
