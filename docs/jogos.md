# Adicionar um jogo ou Mini App

Para descrever uma partida e pedir a implementação completa, use o [prompt de novo jogo](prompt-novo-jogo.md).

## Escolher a integração

Comece com um módulo no serviço `fliperama`. Um domínio exclusivo ou a exigência de sessão do Telegram, por si só, não requer outro container. O [servidor](../server/server.js) centraliza o webhook e o [bot](../server/telegram.js) escolhe o destino pelo comando ou pelo nome curto do callback.

| Exemplo | Quando seguir | Onde conferir |
| --- | --- | --- |
| [Hugatto](../games/hugatto/README.md) | Web e Telegram no mesmo caminho, com placar compartilhado | [Módulo](../games/hugatto/index.js) e [sessão](../games/hugatto/telegram.js). Preserve os caminhos legados apenas para o Hugatto. |
| [Tabelinha](../games/frisbee/README.md) | Domínio próprio no servidor compartilhado, com partidas web e recordes autenticados | [Módulo](../games/frisbee/index.js) com `hostname` e [Caddyfile.fliperama](../Caddyfile.fliperama). O proxy preserva `Host` e bloqueia o webhook no domínio do jogo. |
| [Piruckle](../games/piruckle/README.md) | Dependências nativas e dados isolados, com a Bot API no servidor compartilhado | [Compose da raiz](../compose.yaml), [Dockerfile próprio](../games/piruckle/Dockerfile) com contexto na raiz e [adaptador](../server/piruckle.js). A API interna usa um segredo próprio. O jogo fica fora de `TELEGRAM_REMOTE_GAMES`. |
| [Vestiário](../games/vestiario/README.md) | O serviço do jogo recebe o update e responde ao Telegram | [Compose separado](../games/vestiario/compose.yaml) com o [Dockerfile da raiz](../Dockerfile) e [servidor próprio](../games/vestiario/server.js). O webhook encaminha via `TELEGRAM_REMOTE_GAMES`. Comando e nome curto coincidem. |

Para a imagem compartilhada, confira se o [filtro do build](../.dockerignore) inclui os arquivos necessários e exclui originais, gravações, testes e dados privados. O Piruckle tem [filtro próprio](../games/piruckle/Dockerfile.dockerignore). Se criar um serviço, preserve o usuário `node`, a raiz somente leitura, `/data` gravável e a verificação de `/healthz` na porta interna `8080`. Use o [ensaio local isolado](publicacao.md#ensaio-local-isolado).

## Adicionar um módulo compartilhado

1. Escolha um identificador único, como `meu-jogo`, e crie `games/meu-jogo/`. Guarde a interface e os assets em `public/` e mantenha handlers HTTP, testes e documentação do jogo na mesma pasta.
2. Exporte o jogo em `index.js` com `id` e `create({ mount, env, dataDir, config, store })`. Importe o módulo e inclua-o no [registro](../server/games.js). O servidor monta a interface em `/games/meu-jogo/` e entrega o restante do caminho para o handler do jogo. Use URLs relativas para os assets e as chamadas à API do jogo.
3. Configure a entrada `telegram` no retorno de `create` conforme o tipo abaixo. Use um comando único em minúsculas, com até 32 letras ASCII, números ou sublinhados. Inclua-o na [lista de comandos](telegram.md#comandos). Antes de aplicar `/setcommands` com autorização, confira a lista ativa no BotFather para preservar todas as entradas.
4. Adicione o jogo à tabela do [README do Fliperama](../README.md), rode os testes e prepare a [publicação](publicacao.md). Sinalize cadastros e endereços pendentes.

O objeto retornado por `create` implementa `handle(req, res, path, prefix)` e, se necessário, `close()` para liberar recursos. Dentro de `handle`, a raiz do jogo é `/` e uma API como `/api/scores` pertence ao jogo. O [servidor de arquivos](../server/static.js) serve arquivos de uma raiz pública indicada pelo módulo. Guarde dados persistentes em um subdiretório próprio de `dataDir`, fora da raiz pública. O Hugatto tem [aliases e caminhos de dados legados](publicacao.md#migrar-o-deploy-do-hugatto).

## Gaming Platform

Registre o jogo com `/newgame` no BotFather. Associe o nome curto exato ao comando do bot e implemente `launch(from)`, que recebe quem tocou em **Jogar** e devolve a URL HTTPS de abertura. O bot faz o `sendGame` e encaminha o callback pelo nome curto. [Gaming Platform](https://core.telegram.org/bots/games)

```js
telegram: config && {
  command: 'meu_jogo',
  gameShortName: 'nome_curto_do_botfather',
  launch: () => `${config.origin}${mount}/`,
}
```

Se o jogo precisar de sessão, use [store.sessions(id)](../server/telegram-store.js). O [servidor da Tabelinha](../games/frisbee/index.js) emite um código válido por 90 segundos para quem tocou em **Jogar**. O [cliente](../games/frisbee/public/js/telegram.js) limpa o fragmento da URL e troca o código uma única vez por um cookie de 12 horas com `HttpOnly`, `Secure` e `SameSite=Strict`. Use nome próprio para o cookie e ajuste o caminho ao prefixo da API. A chamada sem identificador do Hugatto existe para preservar sessões anteriores à migração.

## Mini App

Registre um Mini App nomeado no BotFather com a URL HTTPS da sua interface. Use seu link direto no retorno do módulo. O bot envia um botão **Abrir** com esse link, inclusive em grupos. [Links diretos de Mini Apps](https://core.telegram.org/bots/webapps#direct-link-mini-apps)

```js
telegram: config && {
  command: 'meu_app',
  title: 'Meu App',
  miniAppUrl: `https://t.me/${config.username}/meuapp`,
}
```

Se o Mini App usar a identidade do jogador, valide os dados de inicialização em seu backend. Se exigir SDK ou incorporação no Telegram Web, configure a política de conteúdo nas respostas desse módulo e teste nos clientes a que ele se destina. [Integração de Mini Apps](https://core.telegram.org/bots/webapps#initializing-mini-apps)
