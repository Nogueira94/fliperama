import { RULES } from './game.js'
import { panoramaFrame } from './scenes.js'

const floor = RULES.floor
const wrap = (x, period) => ((x % period) + period) % period
function sprite(w, h, draw) {
  const img = document.createElement('canvas')
  img.width = w
  img.height = h
  const ctx = img.getContext('2d')
  const rect = (x, y, width, height, color) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, width, height)
  }
  // Rasterize the rounded edges in single-pixel steps.
  const oval = (cx, cy, rx, ry, color, bottom = h) => {
    for (let dy = -ry; dy <= ry && cy + dy < bottom; dy++) {
      const dx = Math.round(Math.sqrt(1 - (dy / (ry + .2)) ** 2) * rx)
      rect(cx - dx, cy + dy, 2 * dx + 1, 1, color)
    }
  }
  draw(rect, oval)
  return img
}

function cloud(lobes) {
  return sprite(96, 38, (r, oval) => {
    for (const [x, y, radius] of lobes) {
      oval(x, y, radius, Math.round(radius * .83), '#b6e5ff', 34)
    }
    r(12, 31, 72, 3, '#b6e5ff')
    r(20, 34, 55, 1, '#b6e5ff')
    for (const [x, y, radius] of lobes) {
      oval(x - 1, y - 2, radius - 1, Math.round(radius * .8), '#fffef5', 30)
    }
    r(12, 26, 68, 4, '#fffef5')
    for (const [x, y, radius] of lobes) {
      oval(x + 2, y + 3, radius - 2, Math.max(2, Math.round(radius * .54)), '#e3f7ff', 32)
    }
    r(13, 30, 66, 2, '#e3f7ff')
    r(7, 33, 12, 1, '#eefbff')
    r(26, 32, 23, 1, '#e3f7ff')
    r(78, 35, 10, 1, '#e3f7ff')
    r(5, 36, 11, 1, '#f4fcff')
    r(19, 36, 3, 1, '#f4fcff')
  })
}

const clouds = [
  cloud([[10, 29, 8], [23, 25, 12], [38, 21, 17], [56, 23, 14], [69, 27, 10], [82, 29, 7]]),
  cloud([[12, 30, 7], [24, 28, 8], [38, 26, 11], [55, 20, 20], [71, 23, 11], [83, 28, 9]]),
  cloud([[11, 30, 7], [23, 27, 10], [35, 28, 8], [49, 25, 13], [66, 27, 10], [78, 30, 6]]),
]

const ground = sprite(144, 23, (r) => {
  r(0, 0, 144, 23, '#cf7443')
  for (let i = 0; i < 12; i++) {
    const x = i * 12
    const n = (i * 41) % 7
    r(x, 9, 12, 5 + n, '#e6904b')
    r(x + 3, 16 + n, 8, 3, '#df8349')
    r(x, 11 + n, 5, 3, '#f3aa5b')
    r(x + 1, 10 + n, 3, 1, '#ffc868')
    r(x + 8, 14 + (n % 4), 2, 2, '#b45d40')
    r(x + 5, 21, 5, 2, '#b45d40')
  }
  r(0, 0, 144, 10, '#9d4c38')
  r(0, 0, 144, 9, '#354532')
  r(0, 1, 144, 7, '#309342')
  r(0, 1, 144, 5, '#70c934')
  r(0, 1, 144, 3, '#b1e943')
  r(0, 1, 144, 1, '#eaff7b')
  for (let i = 0; i < 18; i++) {
    const x = i * 8
    const n = i * 7 % 3
    r(x + 1, 3, 3, 2, '#a0e73b')
    r(x + 6, 2, 1, 1, '#e2ff77')
    r(x + 1, 8, 4, 2 + n, '#733e32')
    r(x + 1, 7, 4, 2 + n, '#2b753b')
    r(x + 2, 6, 2, 2 + n, '#47ad33')
    r(x + 1, 5, 4, 2, '#76cc33')
    r(x + 6, 5, 1, 2, '#43a330')
  }
})

const thicket = sprite(136, 36, (r, oval) => {
  const leaves = [[0, 27, 18], [13, 19, 12], [28, 21, 18], [47, 21, 10],
    [57, 28, 12], [72, 27, 15], [90, 29, 12], [108, 34, 14], [121, 34, 7], [131, 35, 5]]
  for (const [x, y, n] of leaves) oval(x, y, n + 1, n + 1, '#167775')
  for (const [x, y, n] of leaves) oval(x, y, n, n, '#63cc56')
  for (const [x, y, n] of leaves) {
    oval(x + 1, y + 4, n, n, '#25ae64')
    oval(x + 2, y + 8, n, n, '#128a66')
    r(x - 3, y - n + 1, 4, 2, '#b1ed59')
    r(x - 5, y - n + 3, 2, 2, '#b1ed59')
    r(x + 3, y - n + 5, 3, 2, '#60ce55')
  }
  for (let i = 0; i < 17; i++) {
    const x = i * 8
    const y = 33 - (i * 7) % 5
    r(x, y, 4, 3, '#3db445')
    r(x + 2, y + 1, 4, 4, '#3db445')
    r(x + 2, y + 1, 3, 1, '#93d841')
  }
})

const meadow = sprite(148, 14, (r) => {
  for (let i = 0; i < 10; i++) {
    const x = (i * 43) % 144
    const y = 10 + i % 3
    r(x, y, 1, 2, '#42973c')
    r(x + 1, y + 1, 1, 3, '#42973c')
    r(x + 2, y - 2, 1, 5, '#8ad33f')
    r(x + 3, y, 1, 4, '#42973c')
    r(x + 4, y - 1, 1, 2, '#66b838')
  }
  for (const [x, y, color] of [[15, 5, '#ff7374'], [21, 7, '#fffdf1'], [84, 6, '#fffdf1'], [126, 7, '#ffe83b']]) {
    r(x, y, 1, 14 - y, '#368542')
    r(x - 2, y + 3, 2, 2, '#60b832')
    r(x + 1, y + 5, 2, 2, '#39983c')
    r(x - 2, y - 1, 5, 3, color)
    r(x - 1, y - 2, 3, 5, color)
    r(x - 1, y, 2, 1, '#ffac28')
    r(x, y - 1, 1, 2, '#ffca28')
  }
})

export function sparkle(ctx, x, y, p, color = '#fff') {
  ctx.fillStyle = color
  ctx.fillRect(x - p / 2, y - 3.5 * p, p, 7 * p)
  ctx.fillRect(x - 2.5 * p, y - p / 2, 5 * p, p)
  ctx.fillRect(x - 1.5 * p, y - 1.5 * p, 3 * p, 3 * p)
  ctx.fillStyle = '#fffef1'
  ctx.fillRect(x - p / 2, y - 1.5 * p, p, 3 * p)
}

// Maintain the airy center on both desktop and portrait screens.
const cloudMap = [
  [0.08, 207, 238, 0], [0.87, 181, 202, 1], [0.71, 286, 129, 2],
  [0.28, 311, 120, 2], [0, 407, 376, 1], [0.99, 368, 340, 0],
  [0.25, 456, 214, 0], [0.79, 422, 240, 2],
]

const daylight = ['#46bafa', '#76e1ff', '#b8f5f1', '#fff3b7']

function sky(ctx, width, time, distance, colors = daylight) {
  const gradient = ctx.createLinearGradient(0, 0, 0, floor)
  gradient.addColorStop(0, colors[0])
  gradient.addColorStop(.52, colors[1])
  gradient.addColorStop(.86, colors[2])
  gradient.addColorStop(1, colors[3])
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, width + 1, floor + 1)
  const scale = Math.min(1.35, Math.max(.54, width / 1160))
  const placeCloud = (fraction, y, w, kind, i) => {
    w *= scale
    const drift = distance * (.052 + (i % 3) * .022) + Math.sin(.22 * time + i * 6) * 12
    const x = wrap(width * fraction + w / 2 - drift, width + w) - w
    ctx.drawImage(clouds[kind], Math.round(x), y - w * .27, w, w * .4)
  }
  ctx.globalAlpha = .68
  const bands = Math.ceil(width / (204 * scale))
  for (let i = 0; i <= bands + 2; i++) {
    const x = (i - 1.4) * width / bands - wrap(distance * .03, width / bands)
    ctx.drawImage(clouds[i % 3], x, 429 + Math.sin(i * 5) * 10, 359 * scale, 155)
  }
  ctx.fillStyle = '#fffde4'
  ctx.fillRect(0, 554, width, floor - 554)
  ctx.globalAlpha = .96
  cloudMap.forEach(([x, y, w, kind], i) => placeCloud(x, y, w, kind, i))
  ctx.globalAlpha = 1

  for (let i = 0; i < 13; i++) {
    const x = wrap(width * ((i * .618 + .198) % 1) - distance * .04, width)
    const y = 55 + i * 257 % 360
    const strength = .5 + .5 * Math.sin(time * 2.1 + i * 2)
    ctx.globalAlpha = .32 + .65 * strength
    sparkle(ctx, x, y, (.9 + strength) * scale)
  }
  ctx.globalAlpha = 1
}

function mirror(ctx, img, right, y, w, h) {
  ctx.save()
  ctx.translate(right, y)
  ctx.scale(-1, 1)
  ctx.drawImage(img, 0, 0, w, h)
  ctx.restore()
}

export function landscape(ctx, image, scene, width, time, distance, travel) {
  sky(ctx, width, time, distance, scene.sky)
  const { x, w, h } = panoramaFrame(scene, width, travel)
  // Fill the sides of ultrawide displays without stretching the main image.
  for (let left = x - Math.ceil(Math.max(0, x) / (2 * w)) * 2 * w; left < width; left += 2 * w) {
    ctx.drawImage(image, Math.floor(left), floor - h + 1, w + 1, h)
    if (left + w < width) mirror(ctx, image, Math.ceil(left + 2 * w), floor - h + 1, w + 1, h)
  }
  if (!scene.water) return
  // Sunlight on the water.
  for (let i = 0; i < 24; i++) {
    ctx.globalAlpha = .4 + .4 * Math.sin(i * 4 + time * 2)
    ctx.fillStyle = '#fffde4'
    ctx.fillRect(wrap(i * 163 - distance * .14, width), floor - 5 - (i * 13) % 30, 5 + i % 4 * 3, 2)
  }
  ctx.globalAlpha = 1
  const size = Math.min(width * .29, 385)
  const bushHeight = Math.max(45, size * .26)
  const repeat = width + 1.5 * size
  const scroll = wrap(distance * .48 + size, repeat) - size
  for (const dx of [-scroll, repeat - scroll]) {
    ctx.drawImage(thicket, dx - 10, floor - bushHeight + 1, size, bushHeight)
    mirror(ctx, thicket, width + dx + 10, floor - bushHeight + 1, size, bushHeight)
  }
}

export function groundLine(ctx, width, distance) {
  for (let x = -Math.round(wrap(distance, 432)); x < width; x += 432) {
    ctx.drawImage(ground, x, floor, 433, 69)
  }
  for (let x = -Math.round(wrap(distance, 370)); x < width; x += 370) {
    ctx.drawImage(meadow, x, floor - 34, 370, 35)
  }
}
