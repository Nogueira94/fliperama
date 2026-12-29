import { test, expect } from '@playwright/test'
import { SKINS } from '../public/js/skins.js'
import { RIVALS } from '../public/js/game.js'

const state = (page, screen) => expect(page.locator('#app')).toHaveAttribute('data-screen', screen)
const screenTap = async (page, touch) => {
  const { width, height } = page.viewportSize()
  const input = touch ? page.touchscreen : page.mouse
  await input[touch ? 'tap' : 'click'](Math.round(width * .65), Math.round(height * .64))
}

// Split time advances into short frames so the browser's long-frame pause
// behaves exactly like production. No test hooks in the game are required.
async function tick(page, ms) {
  while (ms > 0) {
    await page.clock.fastForward(Math.min(160, ms))
    ms -= 160
  }
}

test.beforeEach(async ({ page }) => {
  const time = new Date('2026-03-01T10:00:00Z')
  await page.clock.install({ time })
  await page.clock.pauseAt(new Date(time.getTime() + 1000))
  await page.goto('/')
  await state(page, 'menu')
  await tick(page, 100)
})

test('início, todos os trajes e as preferências salvas', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Hugatto' })).toBeVisible()
  await expect(page.locator('#best')).toHaveText('0')
  await expect(page.locator('#skins [data-skin]')).toHaveCount(SKINS.length)
  for (const skin of SKINS) {
    await expect(page.locator('#outfit-name')).toHaveText(skin.label)
    await expect(page.locator('#hero')).toHaveJSProperty('complete', true)
    await expect(page.locator('#hero')).toHaveJSProperty('naturalWidth', 200)
    await page.locator('#next').click()
  }
  await expect(page.locator('#outfit-name')).toHaveText(SKINS[0].label)
  await page.locator('#previous').click()
  await expect(page.locator('#outfit-name')).toHaveText(SKINS.at(-1).label)
  await page.locator('#sound').click()
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
  await state(page, 'menu')
  await page.reload()
  await state(page, 'menu')
  await expect(page.locator('#outfit-name')).toHaveText(SKINS.at(-1).label)
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed', 'false')
  await page.keyboard.press('ArrowRight')
  await expect(page.locator('#outfit-name')).toHaveText(SKINS[0].label)
})

test('galeria permite escolher o Marista, fechar e decolar pelo teclado', async ({ page }) => {
  await page.locator('#wardrobe').click()
  await expect(page.locator('#gallery')).toBeVisible()
  await page.getByRole('button', { name: 'Marista' }).click()
  await expect(page.locator('#gallery')).toBeHidden()
  await expect(page.locator('#outfit-name')).toHaveText('Marista')
  await expect(page.locator('#hero')).toHaveAttribute('src', /marista\.webp$/)
  await page.locator('#wardrobe').click()
  await page.getByRole('button', { name: 'Sortear' }).click()
  await expect(page.locator('#outfit-name')).not.toHaveText('Marista')
  await page.locator('#wardrobe').click()
  await page.locator('#close').click()
  await page.locator('#next').click()
  await page.keyboard.press('Space')
  await state(page, 'playing')
})

test('voo, ponto, recorde, queda, reinício e volta ao menu', async ({ page, hasTouch }) => {
  await page.getByRole('button', { name: 'Jogar', exact: true }).click()
  await state(page, 'playing')
  for (let i = 0; i < 3; i++) {
    await tick(page, 640)
    if (i === 1) await page.keyboard.press('Space')
    else await screenTap(page, hasTouch)
  }
  await expect(page.locator('#score')).toHaveText('0')
  await tick(page, 500)
  await expect(page.locator('#score')).toHaveText('1')
  await expect(page.locator('#best')).toHaveText('1')
  await tick(page, 1800)
  await state(page, 'over')
  await expect(page.locator('#reason')).toHaveText('Hugo caiu no chão!')
  await expect(page.locator('#points')).toHaveText('1')
  await expect(page.locator('#best-label')).toHaveText('Novo recorde!')
  await page.getByRole('button', { name: 'Jogar de novo' }).click()
  await state(page, 'playing')
  await expect(page.locator('#score')).toHaveText('0')
  await tick(page, 1700)
  await state(page, 'over')
  await expect(page.locator('#high')).toHaveText('1')
  await page.locator('#home').click()
  await state(page, 'menu')
  await page.reload()
  await state(page, 'menu')
  await expect(page.locator('#best')).toHaveText('1')
})

test('espaço, colisão com uma torre e nova partida', async ({ page, hasTouch }) => {
  await page.keyboard.press('Space')
  await state(page, 'playing')
  for (let i = 0; i < 7; i++) {
    await tick(page, 220)
    await screenTap(page, hasTouch)
  }
  await tick(page, 550)
  await state(page, 'over')
  const reason = await page.locator('#reason').textContent()
  expect(RIVALS.some(name => reason.startsWith(name))).toBe(true)
  await expect(page.locator('#points')).toHaveText('0')
  await page.keyboard.press('Space')
  await state(page, 'playing')
})

test('pausa congela o voo, inclusive ao sair da janela', async ({ page, hasTouch }) => {
  await screenTap(page, hasTouch)
  await tick(page, 320)
  await page.locator('#pause').click()
  await tick(page, 2000)
  await state(page, 'paused')
  await page.locator('#again').click()
  await state(page, 'playing')
  await page.evaluate(() => window.dispatchEvent(new Event('blur')))
  await state(page, 'paused')
  await page.keyboard.press('p')
  await state(page, 'playing')
  await tick(page, 400)
  await state(page, 'playing')
  await page.keyboard.press('Escape')
  await state(page, 'paused')
  await page.locator('#home').click()
  await state(page, 'menu')
})

test('telas estreitas e paisagem mantêm os controles dentro da área visível', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  for (const [width, height] of [[320, 480], [360, 640], [430, 932], [768, 1024], [568, 320], [915, 412], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await tick(page, 120)
    const result = await page.evaluate(() => {
      const area = q => document.querySelector(q).getBoundingClientRect()
      const visible = q => {
        const { left, top, right, bottom } = area(q)
        return left >= 0 && top >= 0 && right <= innerWidth && bottom <= innerHeight
      }
      return {
        allInside: ['#logo', '#previous', '#next', '#play', '#sound', '.record', '.hint'].every(visible),
        logoAbove: area('#logo').bottom < area('#hero').top,
        selectorAbove: area('#outfit').bottom < area('#play').top,
        noScroll: document.documentElement.scrollWidth <= innerWidth && document.documentElement.scrollHeight <= innerHeight,
      }
    })
    expect(result, width + '×' + height).toEqual({ allInside: true, logoAbove: true, selectorAbove: true, noScroll: true })
    await page.locator('#wardrobe').click()
    const gallery = await page.locator('#gallery').boundingBox()
    expect(gallery.y).toBeGreaterThanOrEqual(0)
    expect(gallery.y + gallery.height).toBeLessThanOrEqual(height)
    await page.locator('#close').click()
    await page.keyboard.press('Space')
    await tick(page, 1720)
    await state(page, 'over')
    const bounds = await page.locator('#overlay .panel').boundingBox()
    expect(bounds.y).toBeGreaterThanOrEqual(0)
    expect(bounds.y + bounds.height).toBeLessThanOrEqual(height)
    const [home, again] = await page.locator('.choices button').evaluateAll(nodes => nodes.map(n => n.offsetHeight))
    expect(home).toBe(again)
    expect(home).toBeGreaterThanOrEqual(44)
    await page.locator('#home').click()
  }
})

test('os sprites têm cantos transparentes e a página usa só arquivos locais', async ({ page }) => {
  const requests = await page.requests()
  expect(requests.some(req => req.url().endsWith('/assets/hugo.webp'))).toBe(true)
  expect(new Set(requests.map(req => new URL(req.url()).origin))).toEqual(new Set([new URL(page.url()).origin]))
  const result = await page.evaluate(() => {
    const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })
    ctx.canvas.width = ctx.canvas.height = 200
    const transparent = [...document.querySelectorAll('#skins img')].map(img => {
      ctx.clearRect(0, 0, 200, 200)
      ctx.drawImage(img, 0, 0)
      const alpha = (x, y) => ctx.getImageData(x, y, 1, 1).data[3]
      return img.naturalWidth === 200 && img.naturalHeight === 200 &&
        alpha(0, 0) === 0 && alpha(199, 199) === 0 &&
        alpha(0, 199) === 0 && alpha(199, 0) === 0 && alpha(100, 100) === 255
    })
    return {
      transparent,
      ready: document.fonts.check('24px Jersey'),
      ids: document.querySelectorAll('[id]').length,
      distinct: new Set([...document.querySelectorAll('[id]')].map(el => el.id)).size,
    }
  })
  expect(result.transparent).toEqual(SKINS.map(() => true))
  expect(result.ready).toBe(true)
  expect(result.ids).toBe(result.distinct)
})

test('armazenamento bloqueado permite jogar e manter o recorde durante a visita', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get() { throw new DOMException('Storage disabled', 'SecurityError') },
    })
  })
  await page.reload()
  await state(page, 'menu')
  await page.locator('#next').click()
  await page.locator('#sound').click()
  await page.keyboard.press('Space')
  for (let i = 0; i < 3; i++) {
    await tick(page, 640)
    await page.keyboard.press('Space')
  }
  await tick(page, 2150)
  await state(page, 'over')
  await expect(page.locator('#high')).toHaveText('1')
  await page.locator('#home').click()
  await expect(page.locator('#best')).toHaveText('1')
})
