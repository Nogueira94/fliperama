# Arte e trajes do Hugo

Os trajes publicados são conversões diretas dos PNGs para WebP de 200 × 200 com compressão sem perdas e canal alfa. Cada um preserva o enquadramento do personagem voltado para a direita. Os PNGs de origem dos trajes e dos cenários estão no histórico do Git, na revisão `320bad2`. Só as versões de jogo ficam na árvore de trabalho.

| Traje | Original em `320bad2` | Sprite em `public/assets/` |
| --- | --- | --- |
| Clássico | `1798499989126.png` | [hugo.webp](../public/assets/hugo.webp) |
| Flamengo | `1798500573462.png` | [flamengo.webp](../public/assets/flamengo.webp) |
| Francês | `1798500709294.png` | [frances.webp](../public/assets/frances.webp) |
| Europeu | `frances.png` | [europeu.webp](../public/assets/europeu.webp) |
| Arsenal | `1798500751358.png` | [arsenal.webp](../public/assets/arsenal.webp) |
| Marista | `1798500925246.png` | [marista.webp](../public/assets/marista.webp) |
| Mago | `1798501043228.png` | [mago.webp](../public/assets/mago.webp) |
| 99 Táxi | `1798501127902.png` | [taxi.webp](../public/assets/taxi.webp) |
| Motorola | `1798501174958.png` | [motorola.webp](../public/assets/motorola.webp) |
| MIT | `1798501347353.png` | [mit.webp](../public/assets/mit.webp) |
| Itaú | `1798501411860.png` | [itau.webp](../public/assets/itau.webp) |

## Substituir ou acrescentar um traje

1. Guarde o original e prepare uma imagem quadrada, de frente para a direita, com fundo transparente. Centralize o corpo e deixe aproximadamente 3% de margem. Mantenha o rosto no centro da área de jogo. Todas as versões compartilham a mesma colisão, deixando chapéu, asas e cauda com folga.
2. Para substituir o clássico, salve o novo arquivo em `public/assets/hugo.webp`. Para acrescentar outro, use um nome novo em minúsculas e registre `{ id: 'nome', label: 'Nome visível' }` em [skins.js](../public/js/skins.js). O `id` é o nome do arquivo sem extensão.
3. Recarregue o jogo, toque no personagem, confira a galeria e jogue com o traje novo. Ao adicionar vários trajes, confira se a galeria continua cabendo na menor tela. Atualize o container para publicar.

Com FFmpeg instalado, o comando abaixo faz a conversão para um novo traje chamado `piloto`. Ele lê um PNG quadrado que já tem transparência. A interpolação por vizinho mais próximo mantém o desenho em pixel art.

```sh
ffmpeg -i piloto.png -vf "scale=200:200:flags=neighbor,format=bgra" -frames:v 1 -c:v libwebp -lossless 1 -compression_level 6 public/assets/piloto.webp
```

O ícone de aba é [icon.png](../public/assets/icon.png). Se quiser que acompanhe o novo clássico, exporte também uma cópia quadrada de 80 × 80 em PNG.

## Cenários

Os sete panoramas ficam em [public/assets/scenes/](../public/assets/scenes/). A tela inicial sorteia um deles a cada carregamento da página. Os nomes dos arquivos seguem os dos PNGs de origem. O panorama `scenes/itau.webp` e o traje `itau.webp` são arquivos diferentes. Se um cenário falhar, o jogo usa o Rio original de 600 × 200 pixels. [Imagem original](../public/assets/rio.png) · [Prompt](prompt-rio.txt)

Cada cenário de voo usa uma imagem WebP de 864 × 288 pixels com transparência no céu. Para converter outro panorama de 3456 × 1152 com FFmpeg, use o comando abaixo.

```sh
ffmpeg -i cidade.png -vf "scale=864:288:flags=area,format=bgra" -frames:v 1 -c:v libwebp -lossless 1 -compression_level 6 public/assets/scenes/cidade.webp
```

Cadastre a imagem em [scenes.js](../public/js/scenes.js) na posição desejada. O campo `id` identifica o arquivo, `label` dá nome ao cenário e `focus` indica o ponto horizontal a manter visível no celular, de 0 à esquerda até 1 à direita. Use `water: true` nos panoramas com água para desenhar reflexos e vegetação ou configure as quatro cores de `sky` para mudar a luz do céu. Confira o recorte no início e no fim de um nível em retrato e paisagem.

## Outras artes e som

- As nuvens, a vegetação, o chão e as torres são sprites originais desenhados em pequenos canvases por [landscape.js](../public/js/landscape.js) e [robots.js](../public/js/robots.js). O título está em [hugatto.svg](../public/assets/hugatto.svg).
- A fonte Jersey 10 é servida localmente com a [licença SIL Open Font License 1.1](../public/assets/fonts/OFL.txt).
- [sound.js](../public/js/sound.js) sintetiza os efeitos curtos. Na colisão, toca o [MP3 fornecido](../public/assets/hello-moto.mp3). O botão de som, a casinha e o reinício interrompem a reprodução. O efeito de colisão sintetizado continua disponível se o navegador usar Web Audio e o MP3 não estiver pronto.
