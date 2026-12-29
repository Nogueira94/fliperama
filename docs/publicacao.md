# Publicar o Fliperama

O serviço `fliperama` serve o Hugatto, a Tabelinha e o webhook compartilhado. O [serviço do Piruckle](../games/piruckle/Dockerfile) tem outra imagem e outra base. Ambos rodam como usuário `node`, com raiz somente leitura e um volume gravável em `/data` por serviço.

| Componente | Configuração |
| --- | --- |
| Diretório recomendado no servidor | `/opt/stacks/fliperama` |
| Compose | [compose.yaml](../compose.yaml) e [compose.prod.yaml](../compose.prod.yaml) |
| Rede externa do proxy | `beammp-manager_default`, configurável por `PROXY_NETWORK` |
| Destinos internos do Caddy | `fliperama:8080`, com alias `hugatto:8080`, e `piruckle:8080` |
| Saúde do servidor | `GET /healthz` |
| Volumes externos | `hugatto_scores` e `piruckle_data`, configuráveis por `FLIPERAMA_DATA_VOLUME` e `PIRUCKLE_DATA_VOLUME` |
| Domínios | `hugatto.dibre.fun` para o Hugatto e o webhook, `tabelinha.dibre.fun` para a Tabelinha e `piruckle.dibre.fun` para a sessão do Piruckle |

Use uma instância por volume. O Rubinho e os outros serviços atrás do Caddy têm seus próprios volumes e continuam sob seus respectivos projetos.

Antes de publicar, obtenha confirmação. Siga a [ordem de ativação do Piruckle](../games/piruckle/README.md#ativação-em-produção) para conferir o DNS, preparar o segundo volume e importar um backup novo depois de validar a coleta.

## Ensaio local isolado

Use um contexto Docker **local**. Confira com `docker context show`. O Compose da raiz define [nomes explícitos para os volumes](https://docs.docker.com/reference/compose-file/volumes/#name). Mudar só o projeto com `-p` ainda permite abrir `hugatto_scores` e `piruckle_data`. Use nomes exclusivos e portas livres por ensaio. A [configuração do shell tem precedência](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/) sobre `--env-file`.

Este exemplo em Bash, na raiz, valida as duas combinações de arquivos e sobe apenas o servidor compartilhado. O Docker escolhe uma porta livre em `127.0.0.1`. O teste da Tabelinha cobre o caminho local e a raiz do domínio via `Host`, sem consultar DNS. Adapte os testes ao jogo novo.

```bash
(
  set -euo pipefail
  projeto="ensaio-$(node -p "require('node:crypto').randomUUID()")"
  export FLIPERAMA_DATA_VOLUME="${projeto}_scores" PIRUCKLE_DATA_VOLUME="${projeto}_piruckle"
  export FLIPERAMA_PORT=0 PIRUCKLE_PORT=0
  export TELEGRAM_BOT_TOKEN= TELEGRAM_WEBHOOK_SECRET= TELEGRAM_REMOTE_GAMES=
  export PIRUCKLE_INTERNAL_SECRET= PIRUCKLE_SOURCE_USER_ID= PIRUCKLE_SOURCE_CHAT_ID=
  compose_ensaio() {
    docker compose --env-file .env.example -p "$projeto" -f compose.yaml -f compose.override.yaml "$@"
  }
  compose_ensaio config --quiet
  docker compose --env-file .env.example -f compose.yaml -f compose.prod.yaml config --quiet
  limpar_ensaio() {
    compose_ensaio down --rmi local
    docker volume rm "$FLIPERAMA_DATA_VOLUME"
  }
  trap limpar_ensaio EXIT
  compose_ensaio up -d --build --wait fliperama
  base="http://$(compose_ensaio port fliperama 8080)"
  curl -fsS "$base/healthz"
  curl -fsS "$base/games/frisbee/" | grep -F '<title>Tabelinha'
  curl -fsS -H 'Host: tabelinha.dibre.fun' "$base/" | grep -F '<title>Tabelinha'
  curl -fsS -H 'Host: tabelinha.dibre.fun' "$base/js/main.js" > /dev/null
  curl -fsS -H 'Host: tabelinha.dibre.fun' "$base/mensagens.json" > /dev/null
)
```

O bloco de limpeza vale **só para esse projeto descartável**. Antes de adaptar o exemplo a outro serviço, isole também os novos volumes, portas, imagens com nome fixo e segredos. Para o [Vestiário](../games/vestiario/docs/publicacao.md), os arquivos Compose ficam em `games/vestiario/`, a imagem se chama `vestiario` e o volume usa `VESTIARIO_DATA_VOLUME`. A porta local padrão `8182` coincide com a do Piruckle. Use `VESTIARIO_PORT` ou `PIRUCKLE_PORT` para separá-las.

O [config --quiet](https://docs.docker.com/reference/cli/docker/compose/config/) valida o modelo sem imprimir credenciais. A variante de produção requer rede e volumes externos. Reserve o `up` com `compose.prod.yaml` para uma publicação autorizada.

## Preparar a versão

Na sua máquina, a partir de uma versão registrada no Git, envie os arquivos de implantação por SSH. Use Linux ou WSL e substitua o destino pelo servidor.

```sh
DESTINO=admin@IP_DO_SERVIDOR
git archive HEAD Dockerfile .dockerignore .env.example package.json package-lock.json \
    compose.yaml compose.prod.yaml Caddyfile.fliperama server games tools/telegram-webhook.js |
    ssh "$DESTINO" 'mkdir -p /opt/stacks/fliperama && tar -x -C /opt/stacks/fliperama'
```

No servidor, prepare o [`.env` do Telegram](telegram.md) se for habilitar o bot. A configuração de produção usa somente os dois arquivos Compose indicados e entra na rede do Caddy sem publicar portas no host.

```sh
cd /opt/stacks/fliperama
docker network inspect beammp-manager_default --format '{{.Name}}'
docker compose -f compose.yaml -f compose.prod.yaml config -q
docker compose -f compose.yaml -f compose.prod.yaml build fliperama piruckle
```

Em uma instalação nova, crie os volumes com `docker volume create hugatto_scores` e `docker volume create piruckle_data` ou configure nomes próprios. Em uma migração, confira o volume existente e siga a seção abaixo antes de subir o serviço.

## Migrar o deploy do Hugatto

O projeto anterior fica em `/opt/stacks/hugatto` e deve estar disponível para rollback. O Fliperama usa o mesmo volume `hugatto_scores`. O Hugatto abre o placar em `/data/scores.sqlite`, e o bot lê sessões e recibos em `/data/telegram.sqlite`. A configuração existente em `/opt/stacks/hugatto/.env` pode ser copiada para o novo diretório com `install -m 0600`. Preserve o token, o usuário, o segredo e a origem para reaproveitar o webhook e as sessões.

Depois de construir a imagem nova, confira o volume, pare a instância anterior e faça a cópia do placar. Execute no servidor antes de iniciar o Fliperama.

```sh
cd /opt/stacks/hugatto
docker volume inspect hugatto_scores --format '{{.Name}}'
docker compose -f compose.yaml -f compose.prod.yaml stop hugatto
umask 077
mkdir -p /opt/stacks/fliperama/backups
docker compose -f compose.yaml -f compose.prod.yaml cp \
    hugatto:/data/scores.sqlite "/opt/stacks/fliperama/backups/scores-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
```

Se a cópia falhar, investigue antes de iniciar o serviço novo. Os endereços `/`, `/telegram`, `/api/scores` e os paths anteriores de sessão e assets continuam atendidos pelo Hugatto. Novos lançamentos usam `/games/hugatto/`. O alias de rede permite reaproveitar a configuração ativa do Caddy e o endereço do webhook.

## Iniciar ou atualizar

```sh
cd /opt/stacks/fliperama
docker compose -f compose.yaml -f compose.prod.yaml up -d --build --wait piruckle
docker compose -f compose.yaml -f compose.prod.yaml up -d --build --wait fliperama
docker compose -f compose.yaml -f compose.prod.yaml ps
docker exec beammp-caddy wget -qO- http://fliperama:8080/healthz
docker exec beammp-caddy wget -qO- http://fliperama:8080/games/hugatto/api/scores
docker exec beammp-caddy wget -qO- http://piruckle:8080/healthz
```

O [Caddyfile.fliperama](../Caddyfile.fliperama) é o bloco de referência para uma instalação nova. Em produção, o container `beammp-caddy` já recebe as portas 80 e 443 e lê `/opt/stacks/beammp-manager/caddy/Caddyfile` no host. Se adicionar um domínio, aponte o DNS para esse proxy e valide o arquivo do Caddy antes de recarregá-lo. A migração no domínio atual funciona com a configuração em uso.

Para a Tabelinha, inclua o bloco de `tabelinha.dibre.fun` no Caddy ativo e preserve o cabeçalho `Host` ao fazer proxy para `fliperama:8080`. Verifique o título da página na raiz e a lista de falas. Depois, use [o cartão da Tabelinha](https://t.me/fliperamagamesbot?game=tabelinha) para conferir o nome de exibição no Telegram.

```sh
curl -fsS https://tabelinha.dibre.fun/ | grep -F 'Tabelinha no Telegram'
curl -fsS https://tabelinha.dibre.fun/mensagens.json
```

Confira o [webhook](telegram.md#registrar-e-conferir-o-webhook) com `info`. A inclusão do Piruckle dispensa mudanças no webhook. Da máquina local, rode os seguintes testes. O verificador consulta o ranking sem gravar partidas.

```sh
curl -fsS https://hugatto.dibre.fun/healthz
curl -fsSI https://hugatto.dibre.fun/games/hugatto/telegram
npm run verify:hugatto -- https://hugatto.dibre.fun
BASE_URL=https://hugatto.dibre.fun npm run test:browser -- games/hugatto
```

## Persistência e rollback

O volume externo sobrevive à recriação dos containers. Para fazer uma cópia consistente dos placares, pare `fliperama`, copie `fliperama:/data/scores.sqlite` (Hugatto) e `fliperama:/data/frisbee/scores.sqlite` (Tabelinha, após a primeira consulta) com `docker compose cp` e religue o serviço. Separe os arquivos por jogo. Preserve o volume e guarde apenas os placares no backup. O banco do bot contém dados temporários de sessão.

Se precisar voltar ao deploy anterior durante a migração, pare o Fliperama e volte a subir o serviço `hugatto` no diretório anterior, com os arquivos Compose originais. Se o Caddy passou a usar `fliperama:8080`, restaure o destino `hugatto:8080`. O volume permanece disponível para o serviço anterior.

### Restaurar o placar do Hugatto

Guarde uma cópia do placar atual antes de restaurar, porque o arquivo da cópia vai substituir as partidas do volume. O comando prepara o banco no mesmo volume, confere o SQLite e a tabela do jogo e só então substitui o arquivo. Execute em `/opt/stacks/fliperama`.

```sh
origem=backups/scores-AAAAMMDDTHHMMSSZ.sqlite
test -s "$origem" &&
docker compose -f compose.yaml -f compose.prod.yaml stop fliperama &&
docker compose -f compose.yaml -f compose.prod.yaml run --rm --no-deps -T fliperama node --input-type=module -e '
  import { readFileSync, renameSync, writeFileSync } from "node:fs"
  import sqlite from "node-sqlite3-wasm"
  const path = "/data/restore.sqlite"
  writeFileSync(path, readFileSync(0))
  const db = new sqlite.Database(path, { readOnly: true })
  if (db.get("PRAGMA integrity_check").integrity_check !== "ok") throw Error("Banco inválido")
  db.get("SELECT id, name, score, run FROM scores LIMIT 1")
  db.close()
  renameSync(path, "/data/scores.sqlite")
' < "$origem" &&
docker compose -f compose.yaml -f compose.prod.yaml up -d --wait fliperama
```
