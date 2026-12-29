# Publicação no servidor do Rubinho

Acesse [hugatto.dibre.fun](https://hugatto.dibre.fun/). O projeto em `/opt/stacks/hugatto` usa um único container para o jogo e o placar compartilhado. O servidor Node.js 24 roda como usuário `node`, com raiz somente leitura, temporários em memória e um volume de dados. A verificação de saúde acessa `/` e `/api/scores` dentro do container.

| Componente | Configuração de produção |
| --- | --- |
| Projeto e serviço Compose | `hugatto`, com nome de container gerado pelo Compose |
| Arquivos | [compose.yaml](../compose.yaml) e [compose.prod.yaml](../compose.prod.yaml) |
| Rede | `beammp-manager_default`, externa. Use `PROXY_NETWORK` para mudar a rede. |
| Destino interno do Caddy | `hugatto:8080` |
| Banco do Hugatto | SQLite em `/data/scores.sqlite`, volume Docker `hugatto_scores` |
| Proxy existente | `beammp-caddy`, com portas públicas 80 e 443 |
| Configuração do proxy | `/opt/stacks/beammp-manager/caddy/Caddyfile`, montado em `/etc/caddy/Caddyfile` |
| Rubinho | `rubinho:8080` em outro container, com projeto, diretório e volume próprios |

O [Dockerfile](../Dockerfile) instala a dependência de produção `node-sqlite3-wasm` com `npm ci`. O servidor expõe `public/`, o placar e a [integração opcional com o Telegram](telegram.md). O primeiro acesso à API cria o banco no volume. O arquivo `/data/telegram.sqlite` guarda separadamente os dados temporários do bot. Preserve o volume nas atualizações. O recorde local de cada navegador é independente.

Mantenha uma instância do Hugatto e o mesmo nome de projeto Compose. A atualização troca apenas o container do jogo. O serviço, a rede externa, o destino do proxy e o domínio continuam os mesmos. O Rubinho usa seu próprio banco. **Não monte o volume do Rubinho no Hugatto.**

## Construir, iniciar e atualizar

Execute os comandos abaixo na raiz do projeto em um terminal Linux ou WSL com a chave SSH já autorizada para o servidor do Rubinho. Substitua `IP_DO_SERVIDOR` pelo endereço do servidor.

```sh
DESTINO=admin@IP_DO_SERVIDOR
ssh "$DESTINO" 'mkdir -p /opt/stacks/hugatto/tools'
scp -r public Dockerfile .dockerignore package.json package-lock.json compose.yaml compose.prod.yaml Caddyfile.hugatto "$DESTINO":/opt/stacks/hugatto/
scp tools/server.js tools/http.js tools/leaderboard.js tools/telegram*.js "$DESTINO":/opt/stacks/hugatto/tools/
```

O arquivo local `compose.override.yaml` fica fora do envio. As opções `-f` abaixo selecionam a configuração que liga o jogo à rede externa sem publicar portas no host. Para ativar o bot, prepare o `.env` no servidor antes de recriar o container e registre o [webhook](telegram.md#registrar-e-conferir-o-webhook) depois de confirmar a saúde do serviço. Execute no servidor após cada envio.

```sh
cd /opt/stacks/hugatto
find public tools -type d -exec chmod 0755 {} +
find public tools -type f -exec chmod 0644 {} +
chmod 0644 Dockerfile .dockerignore package.json package-lock.json compose.yaml compose.prod.yaml Caddyfile.hugatto
docker network inspect beammp-manager_default --format '{{.Name}}'
docker compose -f compose.yaml -f compose.prod.yaml config -q
docker compose -f compose.yaml -f compose.prod.yaml up -d --build --no-deps --wait hugatto
docker compose -f compose.yaml -f compose.prod.yaml ps
docker volume inspect hugatto_scores --format '{{.Name}}'
docker exec beammp-caddy wget -qO- http://hugatto:8080/ | grep '<title>'
docker exec beammp-caddy wget -qO- http://hugatto:8080/api/scores
```

Para construir sem iniciar, use `docker compose -f compose.yaml -f compose.prod.yaml build hugatto`. Para ver erros, use `docker compose -f compose.yaml -f compose.prod.yaml logs --tail 50 hugatto`. Mantenha `config -q` na validação. A saída completa do Compose pode imprimir segredos.

Atualizações do jogo dispensam recarga do Caddy. Se remover arquivos de `public/` no projeto, retire também as cópias obsoletas de `/opt/stacks/hugatto/public/` antes do build. Para voltar a uma versão anterior, reenvie a versão desejada e execute o mesmo comando de atualização. Uma versão antiga sem a API deixa o ranking inacessível enquanto estiver em uso.

## Persistência e cópia de segurança

O volume `hugatto_scores` sobrevive a reinício, reconstrução, recriação do container e `docker compose down`. **Não use `down -v` nem remova esse volume** se quiser preservar o ranking. O volume fica no host Docker. Ao mudar de máquina, leve também uma cópia do banco.

Para fazer uma cópia consistente, interrompa somente o Hugatto enquanto copia o arquivo. O bloco abaixo religa o jogo mesmo se a cópia falhar. Execute no servidor após a primeira inicialização e antes de mudanças no banco.

```sh
cd /opt/stacks/hugatto
(
    set -eu
    umask 077
    mkdir -p -m 700 backups
    destino="backups/scores-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
    docker compose -f compose.yaml -f compose.prod.yaml stop hugatto
    trap 'docker compose -f compose.yaml -f compose.prod.yaml up -d --no-deps --wait hugatto' EXIT
    docker compose -f compose.yaml -f compose.prod.yaml cp hugatto:/data/scores.sqlite "$destino"
    chmod 600 "$destino"
    test -s "$destino"
    printf 'Banco salvo em %s\n' "$destino"
)
```

Para restaurar uma cópia, guarde primeiro o placar atual e pare o Hugatto. O banco restaurado substitui as partidas do volume. Grave-o como o usuário `node` e confira a integridade antes de substituir o arquivo. A etapa de verificação ao final desta página permite conferir o resultado.

```sh
cd /opt/stacks/hugatto
origem=backups/scores-AAAAMMDDTHHMMSSZ.sqlite
test -s "$origem" &&
docker compose -f compose.yaml -f compose.prod.yaml stop hugatto &&
docker compose -f compose.yaml -f compose.prod.yaml run --rm --no-deps -T hugatto node --input-type=module -e '
  import { readFileSync, renameSync, writeFileSync } from "node:fs"
  import sqlite from "node-sqlite3-wasm"
  const path = "/data/restore.sqlite"
  writeFileSync(path, readFileSync(0))
  const db = new sqlite.Database(path, { readOnly: true })
  if (db.get("PRAGMA integrity_check").integrity_check !== "ok") throw Error("Banco inválido")
  db.get("SELECT id, name, score, run FROM scores LIMIT 1")
  db.close()
  renameSync(path, "/data/scores.sqlite")
' < "$origem"
docker compose -f compose.yaml -f compose.prod.yaml up -d --no-deps --wait hugatto
```

## DNS e HTTPS na primeira instalação

Esta etapa já foi feita no ambiente atual. O registro A de `hugatto.dibre.fun` deve apontar para o mesmo IPv4 do servidor do Rubinho. Se existir um AAAA, ele deve levar ao mesmo proxy por IPv6. O Caddy recebe o tráfego das portas 80 e 443, redireciona HTTP para HTTPS e gerencia emissão e renovação do certificado. Mantenha os volumes de dados do proxy.

Inclua o bloco de [Caddyfile.hugatto](../Caddyfile.hugatto) uma única vez no arquivo compartilhado. O Caddy usa um arquivo individual montado por bind. Preserve o arquivo no lugar ao gravar. Primeiro confirme que a configuração ativa e a salva coincidem e que o destino interno do jogo responde.

```sh
cd /opt/stacks/hugatto
cfg=/opt/stacks/beammp-manager/caddy/Caddyfile
if grep -Fq 'hugatto.dibre.fun' "$cfg"; then
    echo 'O domínio já está configurado.'
else
    mkdir -p -m 700 backups
    backup="backups/Caddyfile.$(date -u +%Y%m%dT%H%M%SZ)"
    cp -p "$cfg" "$backup" &&
    { cat "$cfg"; printf '\n'; cat Caddyfile.hugatto; } |
        docker exec -i beammp-caddy caddy validate --config - --adapter caddyfile &&
    cmp "$cfg" "$backup" &&
    {
        { printf '\n'; cat Caddyfile.hugatto; } >> "$cfg" &&
        docker exec beammp-caddy caddy validate --config /etc/caddy/Caddyfile &&
        docker exec beammp-caddy caddy reload --config /etc/caddy/Caddyfile ||
        { cat "$backup" > "$cfg"; echo 'Falha ao aplicar configuração. Cópia restaurada.' >&2; exit 1; }
    }
fi
```

A cópia anterior à instalação inicial está em `/opt/stacks/hugatto/backups/Caddyfile.20261229T000125Z`. Use-a como referência. Se precisar retirar o domínio no futuro, preserve as mudanças posteriores dos outros sites e remova apenas o bloco do Hugatto, valide e recarregue.

## Verificar a publicação

Execute na máquina local a partir do projeto. O teste em navegadores requer as dependências descritas no [README](../README.md#testes).

```sh
curl -I http://hugatto.dibre.fun/
curl -fsSI https://hugatto.dibre.fun/
curl -fsSI https://hugatto.dibre.fun/telegram
curl -fsS https://hugatto.dibre.fun/api/scores
node tools/verify.js
BASE_URL=https://hugatto.dibre.fun npm run test:browser
curl -fsS -o /dev/null -w 'Rubinho %{http_code}\n' https://rubinho.dibre.fun/
curl -fsS -o /dev/null -w 'API %{http_code}\n' https://rubinho.dibre.fun/api/laps
```

O primeiro endereço redireciona para HTTPS. O jogo, o Rubinho e ambas as APIs devem responder com HTTP 200. Um placar vazio devolve `{"scores":[]}`. A verificação não grava pontuações e os testes com `BASE_URL` simulam os envios. No servidor, `docker inspect --format '{{.Name}} {{.State.StartedAt}} {{.RestartCount}}' beammp-caddy rubinho-rubinho-1` permite comparar os containers existentes antes e depois de atualizar o Hugatto.
