# Bot do Fliperama no Telegram

O [@fliperamagamesbot](https://t.me/fliperamagamesbot) recebe mensagens e callbacks em `POST /api/telegram/webhook`. O [registro de jogos](../server/games.js) define os comandos, e o bot envia o cartão de jogo ou o botão de Mini App correspondente.

## Configuração compartilhada

Crie o bot com `/newbot` no [BotFather](https://t.me/BotFather) se necessário. Copie [.env.example](../.env.example) para `.env` no servidor com permissão `0600`.

| Variável | Valor |
| --- | --- |
| `TELEGRAM_BOT_TOKEN` | Token do BotFather |
| `TELEGRAM_BOT_USERNAME` | Usuário do bot, com ou sem `@` |
| `TELEGRAM_WEBHOOK_SECRET` | Segredo aleatório, por exemplo gerado por `openssl rand -hex 32` |
| `TELEGRAM_ORIGIN` | Origem HTTPS do webhook, hoje `https://hugatto.dibre.fun` |

O Compose lê o `.env`. Para rodar fora dele, use `node --env-file=.env server/server.js`. Guarde o token e o segredo no servidor. A integração do Telegram fica indisponível sem as credenciais e os jogos continuam abrindo pela web.

## Jogos em containers próprios

`TELEGRAM_REMOTE_GAMES` lista os jogos que rodam fora deste servidor, como `vestiario=http://vestiario:8080`, separados por vírgula. O nome é o comando e também o nome curto do BotFather. O webhook repassa a eles os comandos e botões correspondentes, com o mesmo segredo. Se um deles não responder, o jogador recebe um aviso e os outros jogos continuam. Sem a variável, só os jogos do [registro](../server/games.js) respondem.

## Comandos

Use `/setcommands` no BotFather para publicar a lista de comandos. As entradas são `hugatto - Jogar Hugatto` e `vestiario - Jogar Um Dia no Vestiário`. Em grupos, os jogadores podem enviar `/hugatto@fliperamagamesbot`. Se o Telegram mostrar **Iniciar** no primeiro acesso, abra a conversa e envie o comando do jogo. Veja [como registrar novos comandos](jogos.md).

## Registrar e conferir o webhook

Com o [deploy](publicacao.md) saudável, rode do diretório do Fliperama no servidor.

```sh
docker compose -f compose.yaml -f compose.prod.yaml exec -T fliperama node tools/telegram-webhook.js info
```

Na primeira configuração ou após trocar endereço ou segredo, reexecute com `set`. O utilitário confere a identidade do bot via `getMe` e verifica a URL, a fila e os tipos `message` e `callback_query`. `set` atualiza a configuração sem descartar a fila. Um bot usa um webhook compartilhado, inclusive quando você adiciona outros jogos. [Bot API](https://core.telegram.org/bots/api#setwebhook)

O webhook valida o segredo antes de ler o JSON. O servidor guarda recibos de updates em `/data/telegram.sqlite` por 48 horas para evitar duplicação, inclusive após reinícios. O mesmo arquivo pode conter sessões temporárias, que devem ficar fora dos backups de placar.
