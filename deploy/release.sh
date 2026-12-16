#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
: "${PATIO_IMAGE:?Informe a imagem publicada no registro}"
: "${ADMIN_PASSWORD:?Defina a senha de administração}"
export COMPOSE_PROJECT_NAME=patio
export PATIO_PORT=${PATIO_PORT:-8080}

check_release() {
  docker compose up --no-build --wait --wait-timeout 120 &&
    curl -fsS --max-time 6 "http://127.0.0.1:$PATIO_PORT/ready"
}

docker compose config --quiet
current=$(docker compose ps --quiet gateway)
previous=""
if [[ -n "$current" ]]; then
  previous=$(docker inspect --format '{{.Config.Image}}' "$current")
fi
docker pull "$PATIO_IMAGE"
if ! check_release; then
  echo "A nova versão falhou na verificação de prontidão." >&2
  if [[ -n "$previous" && "$previous" != "$PATIO_IMAGE" ]]; then
    echo "Restaurando a imagem anterior." >&2
    export PATIO_IMAGE="$previous"
    check_release
  fi
  exit 1
fi
