import { RULES } from './game.js'

const ink = '#251f3d'
// Each tower has its own metal ramp, LED color and visor expression.
const designs = {
  Claude:   ['#ffefd0', '#ffb061', '#ff7444', '#d44632', '#953244', '#ff975d', 'frown'],
  Gemini:   ['#fff0ff', '#dabaff', '#a379fa', '#7847d9', '#512f91', '#d3a5ff', 'star'],
  ChatGPT:  ['#e1fff3', '#77ffce', '#20d7a4', '#0b9a84', '#13706c', '#73ffd1', 'round'],
  Grok:     ['#d4fcff', '#78ddff', '#3398fa', '#3063d7', '#323994', '#7feaff', 'slash'],
  Copilot:  ['#fff6b8', '#ffdf54', '#ffa91f', '#df6f22', '#9c3d37', '#ffe03f', 'wink'],
  DeepSeek: ['#ffedfd', '#ffa5cf', '#fc65b3', '#d03891', '#832b72', '#ff9fd7', 'pixel'],
}

function texture(height, draw) {
  const tile = document.createElement('canvas')
  tile.width = 44
  tile.height = height
  const ctx = tile.getContext('2d')
  draw((x, y, w, h, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  })
  return tile
}

function face(palette, blink) {
  const [light, shine, main, dark, shade, led, mood] = palette
  return texture(36, (r) => {
    // Chamfered casing and striped side pieces.
    r(0, 9, 44, 16, ink)
    r(1, 11, 42, 12, dark)
    r(1, 12, 42, 5, shine)
    r(1, 19, 42, 2, shade)
    r(2, 4, 40, 28, ink)
    r(4, 2, 36, 32, ink)
    r(6, 0, 32, 36, ink)
    r(4, 5, 36, 26, shade)
    r(6, 3, 32, 30, dark)
    r(7, 2, 30, 32, dark)
    r(5, 5, 34, 24, main)
    r(7, 3, 30, 29, main)
    r(7, 2, 30, 2, shine)
    r(5, 4, 3, 2, shine)
    r(4, 6, 2, 22, shine)
    r(7, 2, 9, 1, light)
    r(5, 5, 2, 1, light)
    r(18, 2, 3, 1, light)
    r(37, 5, 2, 25, dark)
    r(33, 31, 4, 2, shade)
    r(7, 32, 29, 1, dark)
    r(8, 33, 27, 1, shade)

    // The matte face panel leaves the lower half free for the name.
    r(7, 7, 30, 21, ink)
    r(9, 5, 26, 25, ink)
    r(8, 8, 28, 17, '#262440')
    r(10, 7, 24, 18, '#2e2c4c')
    r(8, 19, 28, 9, '#211e39')
    r(9, 6, 26, 1, '#161932')
    r(10, 7, 9, 1, '#48456a')
    r(20, 7, 2, 1, '#48456a')
    r(9, 30, 26, 1, shine)
    r(6, 29, 2, 1, light)
    r(36, 30, 2, 1, shade)

    for (const flip of [false, true]) {
      const eye = (x, y, w, h, color = led) => r(flip ? 44 - x - w : x, y, w, h, color)
      if (blink || (mood === 'wink' && flip)) {
        eye(12, 14, 7, 2)
      } else if (mood === 'frown') {
        eye(11, 10, 3, 4)
        eye(13, 11, 3, 5)
        eye(15, 12, 3, 5)
        eye(17, 13, 2, 3)
        eye(13, 12, 2, 2, light)
        eye(15, 13, 2, 2, light)
      } else if (mood === 'star') {
        eye(14, 9, 2, 9)
        eye(11, 12, 8, 3)
        eye(13, 11, 4, 5)
        eye(14, 12, 2, 3, light)
      } else if (mood === 'slash') {
        for (let i = 0; i < 4; i++) eye(11 + i * 2, 10 + i * 2, 3, 2)
      } else if (mood === 'pixel') {
        for (let i = 0; i < 4; i++) {
          eye(11 + i * 2, 10 + i * 2, 2, 2)
          eye(11 + i * 2, 16 - i * 2, 2, 2)
        }
      } else {
        eye(13, 9, 4, 9)
        eye(12, 10, 6, 7)
        eye(13, 10, 2, 2, light)
      }
    }
  })
}

function stem([light, shine, main, dark, shade, led]) {
  return texture(48, (r) => {
    r(5, 0, 34, 48, ink)
    r(7, 0, 30, 48, shade)
    r(7, 0, 3, 48, shine)
    r(10, 0, 24, 48, main)
    r(12, 0, 2, 48, dark)
    r(15, 0, 14, 48, dark)
    r(32, 0, 3, 48, dark)
    r(8, 0, 1, 22, light)
    r(8, 25, 1, 4, light)
    r(16, 0, 2, 13, shade)
    r(17, 12, 2, 3, shade)
    r(19, 14, 2, 11, shade)
    r(18, 23, 4, 4, shade)
    r(19, 24, 2, 2, led)
    r(25, 19, 2, 25, shade)
    r(24, 17, 4, 4, shade)
    r(25, 18, 2, 2, shine)
    for (let i = 0; i < 3; i++) r(19, 32 + i * 3, 4, 1, main)
    r(5, 41, 34, 7, ink)
    r(6, 42, 32, 4, shade)
    r(7, 42, 28, 3, main)
    r(7, 42, 24, 1, shine)
    r(8, 42, 4, 1, light)
    r(17, 43, 10, 2, dark)
  })
}

const robots = Object.fromEntries(Object.entries(designs).map(([name, palette]) => [
  name, { open: face(palette, false), closed: face(palette, true), stem: stem(palette) },
]))

/** (x, y) is the edge facing the player. The upper head stays upright. */
export function tower(ctx, rival, x, y, upper, time, scale = 1) {
  const robot = robots[rival]
  const width = RULES.gateWidth * scale
  const height = RULES.headHeight * scale
  const top = upper ? y - height : y
  const left = Math.round(x - width / 2)
  const stride = 96 * scale
  const length = upper ? top : RULES.floor - top - height
  for (let i = 0; i < length + 1; i += stride) {
    const start = upper ? top - i - stride : top + height + i
    ctx.drawImage(robot.stem, left, Math.floor(start), width, Math.ceil(stride) + 1)
  }
  const blink = (time + rival.length * .69 + (upper ? 1.9 : 0)) % 4.7 < .13
  ctx.drawImage(blink ? robot.closed : robot.open, left, Math.round(top), width, height)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const small = ctx.canvas.clientHeight < 540
  if (small) {
    ctx.fillStyle = '#211e39'
    ctx.fillRect(left + 7 * scale, top + 37 * scale, width - 14 * scale, 25 * scale)
  }
  ctx.font = `${(small ? 29 : 25) * scale}px Jersey, monospace`
  ctx.fillStyle = '#fffdf5'
  ctx.fillText(rival, x, top + 49.5 * scale, (small ? 69 : 56) * scale)
}
