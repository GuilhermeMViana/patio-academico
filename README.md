# Pátio · Gestão acadêmica

[![Qualidade e entrega](https://github.com/GuilhermeMViana/patio-academico/actions/workflows/entrega.yml/badge.svg?branch=main)](https://github.com/GuilhermeMViana/patio-academico/actions/workflows/entrega.yml)

O Pátio permite à secretaria cadastrar alunos, abrir turmas e acompanhar matrículas. Quando duas pessoas disputam a última vaga, o serviço de matrículas aceita apenas uma inscrição ativa. A confirmação fica registrada mesmo que o serviço de notificações esteja fora do ar.

A interface em React consome um gateway Fastify. Quatro microsserviços em TypeScript mantêm bancos SQLite separados. Cada alteração grava um evento na mesma transação dos dados. Um consumidor processa os eventos e entrega as notificações por webhook.

**FIAP MBA · Software Engineering Development · Trabalho 2**

[Arquitetura e decisões](docs/arquitetura.md) · [Deploy e operação](docs/deploy.md) · [Rubrica e roteiro da demonstração](docs/demonstracao.md) · [Checklist de aceitação](docs/checklist-aceitacao.md) · [Tela no celular](docs/celular.png) · [Como contribuir](CONTRIBUTING.md)

![Visão geral com dados fictícios de demonstração](docs/painel.png)

## Obter o projeto

```sh
git clone https://github.com/GuilhermeMViana/patio-academico.git
cd patio-academico
git config --local core.hooksPath .githooks
```

Escolha um dos modos de execução abaixo. Ambos usam a porta 8080 por padrão. Se já tiver a pilha em execução, abra o [painel](http://127.0.0.1:8080) ou o [Swagger](http://127.0.0.1:8080/docs/).

## Executar com Node.js

Use Node.js 22.19.0 e npm. A versão de referência está em `.nvmrc`. Rode estes comandos na raiz do projeto em uma instalação nova.

```sh
npm ci
npm run dev
```

Aguarde a mensagem “Pátio disponível”. Abra o [painel](http://127.0.0.1:8080), a [documentação Swagger](http://127.0.0.1:8080/docs/) ou o [contrato OpenAPI](http://127.0.0.1:8080/docs/json). Use **Ctrl K** ou **⌘ K** para buscar por nome, RA, curso ou turma.

- `npm run dev` compila o servidor e a interface e inicia sete processos. Depois de compilar, `npm start` reaproveita o build. Use Ctrl+C no terminal da execução para parar.
- O modo local usa as portas 8080 a 8086 em loopback. Para outro intervalo, use `PORT=9100 npm start`.
- A primeira execução local cria 64 alunos fictícios, 5 cursos, 8 turmas e 84 matrículas pela API. A carga é ignorada se já houver registros. Para uma base nova e vazia, use `SEED_DEMO=false DATA_DIR=.data/vazia npm start` desde o início.
- O SQLite grava em `.data/`. A versão de referência do Node emite um aviso experimental sobre `node:sqlite`. Não é necessário instalar um servidor SQL.
- Por padrão, o webhook usa o receptor local e nenhuma mensagem sai da máquina. A configuração de uma URL externa desabilita a carga automática de exemplos.

## Executar com OrbStack ou Docker Compose

No macOS com OrbStack instalado, execute `orb start` e confira `docker context show`. O contexto esperado é `orbstack`. Em outros ambientes, use o Docker Engine com o plugin Compose. Libere a porta 8080 ou defina outra em `.env`. Os cinco volumes do Compose são independentes dos arquivos do modo Node.js.

```sh
docker compose build gateway
docker compose up -d --no-build --wait
docker compose run --rm seed
docker compose ps
```

O terceiro comando é opcional. Use-o apenas para demonstração com o receptor local. Para encerrar preservando os volumes, execute `docker compose down`. O [guia de operação](docs/deploy.md) detalha as variáveis, a publicação e a reversão de uma versão.

## Ver uma matrícula de ponta a ponta

1. Com a carga de exemplo, clique em **Nova matrícula**. Selecione Camila Torres (RM10421) e a turma DS-01. Salve com a situação Ativa.
2. Repita o cadastro. A API rejeita a duplicidade com HTTP 409. Verifique que a ocupação só aumentou uma vez.
3. Em **Atividades**, abra a referência da nova matrícula. O identificador de correlação conecta os logs do gateway, a gravação no serviço e o processamento do evento.

| Endereço local | Finalidade |
| --- | --- |
| [Prontidão](http://127.0.0.1:8080/ready) | Verificar o gateway, os quatro serviços e o consumidor |
| [Contrato OpenAPI](http://127.0.0.1:8080/docs/json) | Consultar os esquemas usados pelo Swagger |
| [Métricas](http://127.0.0.1:8080/metrics) | Conferir requisições, erros e duração no gateway |

## Testar

No macOS, os testes usam o Google Chrome instalado no caminho padrão. Se ele não estiver disponível, instale o Chromium do Playwright com `npx playwright install chromium`. O ambiente de UI requer o build e usa um banco temporário. Os testes de integração abrem portas locais efêmeras.

| Comando | O que confere |
| --- | --- |
| `npm run verify` | Tipos, compilação e todas as suítes abaixo |
| `npm run test:unit` | 10 testes de regras, validação, transações e reentrega |
| `npm run test:integration` | 5 testes com HTTP, persistência, concorrência, indisponibilidade e autenticação |
| `npm run test:ui` | 4 testes no navegador, inclusive em 390 px de largura |
| `npm run format:check` | Formatação dos fontes e testes |
| `npm run smoke` | Prontidão, HTML, Swagger e dados de uma pilha já iniciada |

## Branches e entrega

A `main` contém a versão estável. Crie uma branch curta a partir de `dev` e abra o pull request de volta para `dev`. Para promover a integração, abra um pull request de `dev` para `main`. O [guia de contribuição](CONTRIBUTING.md) explica os fluxos de release e hotfix, os hooks locais e as mensagens no formato Conventional Commits.

A [esteira](.github/workflows/entrega.yml) valida o histórico, o build, os testes e uma implantação Docker temporária. Tags `v*` de commits da `main` publicam a imagem testada no GHCR. O deploy para um host próprio é opcional e depende de [configuração explícita](docs/deploy.md#integração-e-entrega-contínuas).

## Encontrar o código

| Local | Responsabilidade |
| --- | --- |
| [web/src](web/src) | SPA em React com gráficos, formulários e atividades |
| [src/gateway](src/gateway) | Entrada única, composição do painel, Swagger e autenticação opcional |
| [src/services](src/services) | Regras dos quatro serviços, casos de uso, portas e repositório SQLite |
| [src/events](src/events) | Outbox, consumidor idempotente, entrega e receptor de demonstração |
| [src/shared](src/shared) | Contratos Zod, HTTP, configuração, métricas e transações |
| [scripts](scripts) | Inicialização, dados fictícios, saúde e teste da pilha |
| [tests](tests) | Testes unitários, de integração e de interface |
| [Dockerfile](Dockerfile) e [Compose](compose.yaml) | Empacotamento e implantação em um host |
| [GitHub Actions](.github/workflows/entrega.yml) | Validação, publicação por tag e deploy condicionado |

O exemplo funciona em uma máquina, com uma instância por serviço e um único perfil de secretaria. Para dados reais e acesso pela internet, veja os limites e pré-requisitos em [Arquitetura](docs/arquitetura.md#limites-de-operação).
