# Hugatto no Telegram

Abra o [@fliperamagamesbot](https://t.me/fliperamagamesbot), envie `/hugatto` e toque em **Jogar**. Em um grupo com o bot, envie `/hugatto@fliperamagamesbot`. Cada pessoa que toca no botão recebe uma entrada própria para o mesmo jogo em [hugatto.dibre.fun](https://hugatto.dibre.fun/).

## Cadastrar o jogo

1. Em [@BotFather](https://t.me/BotFather), crie o bot com `/newbot` se necessário. Guarde o token no servidor e permita que o bot entre em grupos.
2. Envie `/newgame`, escolha o bot e siga as instruções da [Gaming Platform](https://core.telegram.org/bots/games). Use **Hugatto**, uma descrição que mencione o ranking público e a [capa de 640 × 360](hugatto-telegram.png). O GIF é opcional.
3. Use o nome curto exato confirmado pelo BotFather. Para este jogo é `hugatto`. A abertura usa [sendGame](https://core.telegram.org/bots/api#sendgame) e [answerCallbackQuery](https://core.telegram.org/bots/api#answercallbackquery), sem SDK de Mini Apps, modo inline ou placar nativo do Telegram.
4. No menu de comandos, cadastre `hugatto - Jogar Hugatto` com `/setcommands` ou [setMyCommands](https://core.telegram.org/bots/api#setmycommands). Somente `/hugatto` envia este jogo. Se o Telegram mostrar **Iniciar** no primeiro acesso, envie `/hugatto` depois de abrir a conversa.

## Configurar o servidor

O bot é opcional. Sem configuração completa e válida, as APIs do Telegram ficam desativadas e o jogo web continua disponível. No servidor, crie `/opt/stacks/hugatto/.env` com permissão `0600`. Use [.env.example](../.env.example) como modelo e substitua os dois valores ilustrativos.

```dotenv
TELEGRAM_BOT_TOKEN=123456789:substitua_pelo_token_do_BotFather
TELEGRAM_BOT_USERNAME=fliperamagamesbot
TELEGRAM_GAME_SHORT_NAME=hugatto
TELEGRAM_WEBHOOK_SECRET=substitua_por_um_segredo_aleatorio
TELEGRAM_ORIGIN=https://hugatto.dibre.fun
```

Gere o segredo uma vez com `openssl rand -hex 32`. A [Bot API](https://core.telegram.org/bots/api#setwebhook) aceita de 1 a 256 letras ASCII, números, `-` ou `_`. Mantenha as credenciais fora do Git, de `public/` e dos logs. O Compose injeta só as variáveis indicadas no [compose.yaml](../compose.yaml). Com Node 20.10 ou superior, também é possível iniciar da raiz com `node --env-file=.env tools/server.js`. A origem configurada precisa de HTTPS para a sessão.

## Registrar e conferir o webhook

Siga a [publicação](publicacao.md) para reconstruir o serviço. O Caddy existente encaminha `POST /api/telegram/webhook` ao Node pelo mesmo domínio, sem nova porta ou certificado. Com o serviço saudável, execute no servidor.

```sh
cd /opt/stacks/hugatto
docker compose -f compose.yaml -f compose.prod.yaml exec -T hugatto node tools/telegram-webhook.js set
docker compose -f compose.yaml -f compose.prod.yaml exec -T hugatto node tools/telegram-webhook.js info
```

O [utilitário](../tools/telegram-webhook.js) confere `getMe` e, no comando `set`, chama `setWebhook` com a URL `https://hugatto.dibre.fun/api/telegram/webhook`, `secret_token` e `allowed_updates` igual a `["message","callback_query"]`. Isso substitui o webhook anterior do bot. A configuração não descarta updates pendentes. Não use `getUpdates` em paralelo.

Os dois comandos consultam [getWebhookInfo](https://core.telegram.org/bots/api#getwebhookinfo). Confira a URL, os dois tipos, a fila `pending_update_count` e eventuais erros recentes. O utilitário termina com erro se a URL ou os tipos divergirem. Depois de trocar o segredo, recrie o serviço e repita `set`. Em publicações normais com a mesma configuração, basta `info`.

## Do botão ao ranking

- O webhook verifica `X-Telegram-Bot-Api-Secret-Token` antes de ler até 64 KiB de JSON. O servidor reserva cada `update_id` por 48 horas antes de chamar a Bot API. A reserva sobrevive a reinícios. Se houver timeout de 4 segundos com entrega incerta, um novo comando permite tentar novamente sem republicar pelo mesmo update.
- O primeiro botão tem `callback_game: {}`. Para o jogo esperado, o servidor usa `callback_query.from`, responde com `cache_time: 0` e abre `/telegram#code=…`. O [fragmento](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment) fica fora das requisições HTTP. O cliente o remove do histórico antes de trocar o código por POST. Não registre corpos de requisições, cookies nem URLs de lançamento em ferramentas de diagnóstico.
- O código aleatório de 32 bytes vale 90 segundos e é consumido uma única vez por `POST /api/telegram/session`. O cookie tem `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api/telegram` e duração de 12 horas. `GET /api/telegram/session` confirma o nome após a troca e nos recarregamentos. A página de entrada e as respostas das APIs usam `Cache-Control: no-store`.
- `/data/telegram.sqlite` guarda hashes de códigos e cookies, ID e nome do jogador e recibos de updates. A validade é verificada a cada uso e as entradas vencidas são limpas no acesso, no máximo uma vez por minuto. Mantenha esse arquivo privado e fora do backup do placar.
- `POST /api/telegram/scores` recebe `score`, `run` e o identificador `skin` do Hugo usado. O nome vem exclusivamente da sessão. Uma sessão ausente ou expirada retorna 401. Volte ao botão **Jogar** no Telegram. Enquanto o resultado continuar aberto, **Tentar enviar de novo** mantém os dados da mesma partida.
- Os dois acessos gravam em `scores.sqlite` e leem `GET /api/scores`. O placar público ordena por pontos e depois pela ordem de gravação. Os IDs nessa resposta identificam partidas. Nomes livres na web podem coincidir com nomes do Telegram. Ambos os clientes calculam seus pontos.

## Verificação

Rode `npm test` e `npm run test:browser`. O teste com `BASE_URL` simula os envios e as sessões do Telegram. Na verificação manual, envie `/hugatto` em privado e `/hugatto@fliperamagamesbot` no grupo. Peça a outra pessoa que pressione **Jogar** na mesma mensagem. Confira o nome na abertura, gire o aparelho no meio do voo, pause, abra os diálogos e jogue outra partida. Confira o nome da pessoa e a miniatura do Hugo no ranking web se a partida ficar no top 10.

| Ambiente | Verificação |
| --- | --- |
| Node e SQLite locais | Bot API simulada com privado, grupos, repetição, expiração, nome e ranking compartilhado |
| Chromium, Firefox e WebKit no Playwright | Toque e tamanhos emulados, rotação, margem superior, teclado virtual, reenvio e armazenamento bloqueado |
| HTTPS local com Bot API simulada | Cookie real, recarregamento, partida e leitura pelo acesso web nos três motores |
| Telegram em produção | Funcionamento confirmado pelo responsável pelo jogo em 29/12/2026, sem identificação do aplicativo ou tipo de conversa |
| Telegram Android | Pendente de teste no aplicativo |
| Telegram iOS | Pendente de teste no aplicativo |
| Telegram Desktop | Pendente de teste no aplicativo |

A CSP preserva `frame-ancestors 'none'` em todas as respostas. O jogo ajusta a câmera à área útil, mesmo sem tela cheia. A emulação de navegador não confirma o comportamento de uma WebView nativa.
