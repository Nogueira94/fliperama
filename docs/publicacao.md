# Publicação no servidor do Rubinho

Acesse [hugatto.dibre.fun](https://hugatto.dibre.fun/). O Hugatto é uma aplicação estática independente em `/opt/stacks/hugatto`. O Nginx roda como usuário `nginx` com raiz somente leitura, arquivos temporários em memória e uma verificação de saúde em `127.0.0.1:8080` dentro do container.

| Componente | Configuração de produção |
| --- | --- |
| Projeto e serviço Compose | `hugatto`, com nome de container gerado pelo Compose |
| Arquivos | [compose.yaml](../compose.yaml) e [compose.prod.yaml](../compose.prod.yaml) |
| Rede | `beammp-manager_default`, externa. Use `PROXY_NETWORK` para mudar a rede. |
| Destino interno do Caddy | `hugatto:8080` |
| Proxy existente | `beammp-caddy`, com portas públicas 80 e 443 |
| Configuração do proxy | `/opt/stacks/beammp-manager/caddy/Caddyfile`, montado em `/etc/caddy/Caddyfile` |
| Rubinho | `rubinho:8080` em outro container, com projeto, diretório e volume próprios |

A imagem inclui apenas o conteúdo de `public/` e a configuração do Nginx. O Nginx revalida o cache com o navegador. Não há servidor Node, credenciais, banco de dados ou volume persistente para o jogo.

## Construir, iniciar e atualizar

Execute os comandos abaixo na raiz do projeto em um terminal Linux ou WSL com a chave SSH já autorizada para o servidor do Rubinho. Substitua `IP_DO_SERVIDOR` pelo endereço do servidor.

```sh
DESTINO=admin@IP_DO_SERVIDOR
ssh "$DESTINO" 'mkdir -p /opt/stacks/hugatto'
scp -r public Dockerfile .dockerignore nginx.conf compose.yaml compose.prod.yaml Caddyfile.hugatto "$DESTINO":/opt/stacks/hugatto/
```

O arquivo local `compose.override.yaml` fica fora do envio. As opções `-f` abaixo selecionam a configuração que liga o jogo à rede externa sem publicar portas no host. Execute no servidor após cada envio.

```sh
cd /opt/stacks/hugatto
find public -type d -exec chmod 0755 {} +
find public -type f -exec chmod 0644 {} +
chmod 0644 Dockerfile .dockerignore nginx.conf compose.yaml compose.prod.yaml Caddyfile.hugatto
docker network inspect beammp-manager_default --format '{{.Name}}'
docker compose -f compose.yaml -f compose.prod.yaml config -q
docker compose -f compose.yaml -f compose.prod.yaml up -d --build --no-deps --wait hugatto
docker compose -f compose.yaml -f compose.prod.yaml ps
docker exec beammp-caddy wget -qO- http://hugatto:8080/ | grep '<title>'
```

Para construir sem iniciar, use `docker compose -f compose.yaml -f compose.prod.yaml build hugatto`. Para ver erros, use `docker compose -f compose.yaml -f compose.prod.yaml logs --tail 50 hugatto`.

Atualizações do jogo dispensam recarga do Caddy. Se remover arquivos de `public/` no projeto, retire também as cópias obsoletas de `/opt/stacks/hugatto/public/` antes do build. Para voltar a uma versão anterior, reenvie a versão desejada e execute o mesmo comando de atualização. O recorde de cada jogador continua no navegador.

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
node tools/verify.js
BASE_URL=https://hugatto.dibre.fun npm run test:browser
curl -fsS -o /dev/null -w 'Rubinho %{http_code}\n' https://rubinho.dibre.fun/
curl -fsS -o /dev/null -w 'API %{http_code}\n' https://rubinho.dibre.fun/api/laps
```

O primeiro endereço redireciona para HTTPS. O jogo, o Rubinho e a API devem responder com HTTP 200. No servidor, `docker inspect --format '{{.Name}} {{.State.StartedAt}} {{.RestartCount}}' beammp-caddy rubinho-rubinho-1` permite confirmar que a recarga preservou os containers existentes.
