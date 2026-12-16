# Deploy e operação do Pátio

## Um host Docker

O [Dockerfile](../Dockerfile) compila a SPA e o servidor no primeiro estágio. O segundo recebe o build e as dependências de execução. Os sete processos usam essa imagem como usuário sem privilégios. O [Compose](../compose.yaml) publica apenas o gateway em loopback. Monta cinco volumes separados, um para cada serviço que mantém dados, e usa o DNS interno para localizar os processos. O receptor guarda em memória os últimos 200 IDs recebidos.

Na raiz do projeto, use o plugin Docker Compose com suporte a `--wait`. A imagem é compartilhada, portanto basta construir o serviço que declara o build.

```sh
docker compose --profile demo config --quiet
docker compose build gateway
docker compose up -d --no-build --wait --wait-timeout 120
docker compose ps
curl -fsS http://127.0.0.1:8080/ready
```

Se o app em Node já ocupar 8080, defina `PATIO_PORT=8180` no arquivo `.env` antes de subir o Compose. Nesse caso, use 8180 nas URLs acessadas pelo host. As portas internas permanecem iguais.

Para uma demonstração com o webhook local e bases vazias, execute `docker compose run --rm seed`. A carga cria 161 registros pela API. O comando verifica se as quatro listas estão vazias antes de iniciar. Se houver falha no meio da carga, confira o que foi salvo antes de continuar. O script não sobrescreve registros.

Em uma instalação de desenvolvimento com Node e o build disponível, execute `npm run smoke -- --demo` para verificar os dados originais, o contrato e pelo menos um webhook de matrícula entregue. Para bases alteradas, retire `-- --demo`. O teste lê as variáveis do terminal.

## Parâmetros

Copie [o exemplo](../.env.example) para `.env` se quiser alterar o Compose. No modo local, exporte as variáveis no terminal. A execução via npm não lê `.env` automaticamente.

| Variável | Efeito |
| --- | --- |
| `PATIO_PORT` | Porta do gateway publicada pelo Docker. Padrão 8080. |
| `PATIO_IMAGE` | Imagem que o Compose usa para todos os processos. Padrão `patio:local`. |
| `PORT` | Primeira porta no modo Node. As demais seguem até `PORT+6`. |
| `DATA_DIR` | Diretório SQLite no modo Node. Padrão `.data`. Dentro dos contêineres é `/data`. |
| `SEED_DEMO` | Apenas no iniciador local. Use `false` para não criar exemplos ou `true` para solicitar a carga inicial. |
| `ADMIN_PASSWORD` | Ativa HTTP Basic no gateway, usuário `admin`. Saúde e prontidão permanecem acessíveis. Use com HTTPS fora de loopback. |
| `WEBHOOK_URL` | Ausente usa o receptor interno. Uma string vazia desliga novas entregas. Uma URL habilita o destino escolhido. |
| `LOG_LEVEL` | Nível dos logs estruturados. O padrão é `info`. |
| `GATEWAY_URL` | Endereço completo utilizado pelos scripts de carga e smoke. Útil quando se altera a porta publicada. |

### Contrato do webhook

O serviço de eventos faz um POST com JSON, os cabeçalhos `Idempotency-Key` e `X-Correlation-Id` e tempo limite de 2,5 segundos. O exemplo omite nomes, RA e e-mail.

```json
{
  "text": "Pátio • Criação em Matrículas • 2026-08-12T14:30:00.000Z",
  "eventoId": "8dce9169-0ab4-4017-aa19-dce3cb954bbd"
}
```

O destino deve responder com 2xx. Para encaminhar ao Teams, configure um fluxo que receba esse objeto, publique o campo `text` no canal autorizado e descarte repetições de `eventoId`. O adaptador envia JSON genérico. A integração testada usa o receptor incluído. Não versione URLs com tokens. Se trocar de destino, confira entregas pendentes antes de religar o consumidor.

## Integração e entrega contínuas

O [workflow](../.github/workflows/entrega.yml) executa em pull requests com destino a `dev` e `main`, pushes para essas branches, tags `v*` e disparos manuais. A primeira etapa valida o [fluxo de contribuição](../CONTRIBUTING.md) e o histórico de commits.

1. **Verificação** instala as dependências do lockfile, audita pacotes de produção, valida formatação e tipos, compila e roda as três suítes. O runner Linux cria uma pilha descartável com Docker, aplica a carga, verifica a aplicação e encerra apenas os volumes de teste.
2. **Publicação** ocorre em um push de tag `v*` após os testes e a confirmação de que o commit já faz parte da `main`. O job usa a própria imagem que foi testada e a publica no GitHub Container Registry com o SHA do commit. Habilite a escrita de pacotes para o repositório.
3. **Deploy** é opcional. Para ativar, configure a variável de repositório `PATIO_DEPLOY=true`, restrinja as tags de release e crie o ambiente protegido `producao`. Use um runner de confiança no host de destino com etiquetas `self-hosted`, `linux`, `x64` e `patio`, Docker Compose, Bash e curl. Defina o segredo `ADMIN_PASSWORD` e, se necessário, `WEBHOOK_URL`. Sem o segundo segredo, o job desliga as entregas externas. O job não carrega exemplos.
4. **Prontidão e reversão** ficam a cargo do [script de release](../deploy/release.sh). Ele baixa a imagem, espera os serviços e verifica `/ready`. Se a nova versão falhar e houver uma versão anterior conhecida, tenta subir a imagem anterior. O job reporta a falha mesmo se a reversão funcionar.

A imagem publicada pelo runner é Linux x64. Em um Mac Apple Silicon, construa localmente pelo Compose. Para expor o sistema fora do host, use um proxy reverso com TLS, preserve o cabeçalho Host e restrinja o acesso. A implantação padrão fica em loopback.

## Diagnóstico e dados

| Sintoma | Onde verificar |
| --- | --- |
| Serviço não inicia | `docker compose ps` e `docker compose logs --tail 80 gateway matriculas` |
| Erro 409 no formulário | A mensagem informa o conflito. Veja capacidade, vínculos ou duplicidade. |
| Evento ainda não chegou | Consulte `docker compose logs --tail 80 eventos receptor` e aguarde o reenvio automático. |
| Webhook com estado Falhou | O limite de tentativas foi atingido. Confira o destino e o ID antes de reprocessar manualmente no sistema receptor. |
| API lenta | Consulte `/metrics` no serviço e siga o ID de correlação nos logs. |

Use `docker compose down` para encerrar sem descartar dados. Antes de atualizar o esquema, interrompa as gravações e faça um backup consistente dos cinco volumes com os processos parados. Teste a restauração em outra pilha. A reversão de imagem não desfaz alterações no banco. A primeira versão cria o esquema com SQL na inicialização. Mudanças incompatíveis exigirão migrações versionadas.
