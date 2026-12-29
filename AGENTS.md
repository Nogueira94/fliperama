# Fliperama

Ao criar um jogo, siga o [prompt de novo jogo](docs/prompt-novo-jogo.md). Use a descrição enviada pelo autor como o trecho “Ideia do jogo”. Aplique o roteiro completo apenas a novos jogos.

- Leia o [README](README.md) e o [guia de integração](docs/jogos.md). Prefira um módulo em `games/<id>/` no servidor compartilhado. Preserve o [bot e o webhook únicos](docs/telegram.md).
- Mantenha credenciais e dados reais fora do repositório, dos testes e das gravações. Para testar com Docker, siga o [ensaio local isolado](docs/publicacao.md#ensaio-local-isolado).
- Para mudanças de código, rode `npm test` e os testes de navegador dos jogos afetados. Para documentação, confira links, caminhos e comandos locais pertinentes.
- Separe simulações de testes no Telegram real. Alterações em produção, DNS, webhook e BotFather exigem autorização explícita.
