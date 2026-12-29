import { advance, flap, startGame } from './game.js'
import { Renderer } from './renderer.js'
import { Sound } from './sound.js'
import { SKINS } from './skins.js'

const get = id => document.getElementById(id)
const canvas = get('game')
const app = get('app')
const gallery = get('gallery')
const sound = new Sound()
const images = new Map()
let screen = 'loading'
let renderer
let game = null
let lastFrame = 0
let hitTime = 0
let animationTime = 0
let dirty = true

// Private browsing and some embedded webviews disable local storage.
function read(key) {
  try { return localStorage.getItem('hugatto.' + key) } catch { return null }
}
function save(key, value) {
  try { localStorage.setItem('hugatto.' + key, String(value)) } catch { /* session only */ }
}
function readRecord() {
  const value = Number(read('recorde'))
  return Number.isSafeInteger(value) && value > 0 ? value : 0
}

let best = readRecord()
let previousBest = best
let skin = Math.max(0, SKINS.findIndex(s => s.id === read('hugo')))
sound.enabled = read('som') !== 'off'

function updateSound() {
  const button = get('sound')
  button.setAttribute('aria-pressed', sound.enabled)
  button.title = (sound.enabled ? 'Desligar' : 'Ligar') + ' som (M)'
  get('sound-waves').setAttribute('href', sound.enabled ? '#waves' : '#mute')
}

function toggleSound() {
  sound.enabled = !sound.enabled
  save('som', sound.enabled ? 'on' : 'off')
  updateSound()
  sound.play('switch')
}

function animate(node, name) {
  node.classList.remove(name)
  void node.offsetWidth
  node.classList.add(name)
}

function choose(delta) {
  skin = (skin + delta + SKINS.length) % SKINS.length
  const { id, label } = SKINS[skin]
  get('hero').src = images.get(id).src
  get('hero').alt = 'Hugo ' + label
  get('outfit-name').textContent = label
  get('selection').textContent = `${label}, ${skin + 1} de ${SKINS.length}`
  for (const [i, button] of [...get('skins').querySelectorAll('[data-skin]')].entries()) {
    button.setAttribute('aria-pressed', i === skin)
  }
  if (delta) {
    save('hugo', id)
    animate(get('hero'), 'swap')
    sound.play('switch')
  }
}

function setupGallery() {
  const closeGallery = () => {
    gallery.close()
    get('wardrobe').blur()
  }
  const pick = index => {
    choose(index - skin)
    closeGallery()
  }
  for (const [index, { id, label }] of SKINS.entries()) {
    const option = document.createElement('button')
    option.dataset.skin = id
    const image = images.get(id)
    image.alt = ''
    image.draggable = false
    option.append(image, label)
    option.onclick = () => pick(index)
    get('random').before(option)
  }
  get('random').onclick = () => pick((skin + 1 + Math.floor(Math.random() * (SKINS.length - 1))) % SKINS.length)
  get('wardrobe').onclick = () => {
    gallery.showModal()
    get('skins').children[skin].focus()
  }
  get('close').onclick = closeGallery
  gallery.oncancel = event => {
    event.preventDefault()
    closeGallery()
  }
  gallery.onclick = event => {
    if (event.target === gallery) closeGallery()
  }
}

function show(next) {
  const dialog = next === 'over' || next === 'paused'
  screen = app.dataset.screen = next
  get('menu').hidden = next !== 'menu'
  get('hud').hidden = dialog
  get('score').hidden = next !== 'playing'
  get('pause').hidden = next !== 'playing'
  get('overlay').hidden = !dialog
  if (dialog) {
    const paused = next === 'paused'
    const record = !paused && game.score > previousBest
    get('message').textContent = paused ? 'Pausa' : 'Fim de jogo'
    get('reason').textContent = paused ? 'Passe entre as IAs para pontuar.'
      : game.hit === 'ground' ? 'Hugo caiu no chão!' : `${game.hit} bloqueou o caminho!`
    get('points').textContent = game.score
    get('high').textContent = best
    get('best-label').textContent = record ? 'Novo recorde!' : 'Recorde'
    get('best-label').classList.toggle('new', record)
    get('again').querySelector('span').textContent = paused ? 'Continuar' : 'Jogar de novo'
    get('again').querySelector('use').setAttribute('href', paused ? '#play-icon' : '#replay')
    get('again').focus({ preventScroll: true })
  } else {
    document.activeElement?.blur()
  }
  dirty = true
}

function start() {
  game = startGame()
  previousBest = best
  hitTime = 0
  renderer.reset()
  get('score').textContent = '0'
  show('playing')
  lastFrame = performance.now()
  jumpEffect()
}

function jumpEffect() {
  renderer.flapAt = { y: game.y, time: game.elapsed }
  sound.play('flap')
}

function pause() {
  if (screen === 'playing') show('paused')
}

function resume() {
  show('playing')
  lastFrame = performance.now()
}

function action() {
  if (screen === 'playing') {
    flap(game)
    jumpEffect()
  } else if (screen === 'paused') {
    resume()
  } else if (screen === 'menu' || screen === 'over') {
    start()
  }
}

function update(dt, now) {
  const score = game.score
  advance(game, dt, renderer.behind, renderer.ahead)
  if (score !== game.score) {
    renderer.scoredAt = game.elapsed
    get('score').textContent = game.score
    animate(get('score'), 'point')
    sound.play('point')
    if (game.score > best) {
      best = Math.max(game.score, readRecord())
      get('best').textContent = best
      save('recorde', best)
    }
  }
  if (game.hit) {
    hitTime = now
    sound.play('hit')
    show('impact')
  }
}

function frame(now) {
  const dt = Math.max(0, (now - lastFrame) / 1000)
  lastFrame = now
  if (screen === 'playing') {
    // Don't drop the player through a gate if the browser was suspended.
    if (dt > .4) pause()
    else update(dt, now)
  }
  if (screen === 'impact' && now - hitTime >= 340) show('over')
  const active = screen === 'playing' || screen === 'impact' || screen === 'menu'
  if (active) animationTime += Math.min(dt, .1)
  if (active || dirty) {
    renderer.draw(game, images.get(SKINS[skin].id), animationTime, hitTime ? (now - hitTime) / 1000 : 0)
    dirty = false
  }
  requestAnimationFrame(frame)
}

function fullscreenAction() {
  const full = !!document.fullscreenElement
  const label = full ? 'Sair da tela cheia' : 'Tela cheia'
  get('fullscreen').title = label
  get('fullscreen').setAttribute('aria-label', label)
  get('fullscreen').querySelector('use').setAttribute('href', full ? '#shrink' : '#expand')
}

function controls() {
  get('previous').onclick = () => choose(-1)
  get('next').onclick = () => choose(1)
  get('play').onclick = action
  get('pause').onclick = pause
  get('sound').onclick = toggleSound
  get('again').onclick = action
  get('home').onclick = () => {
    game = null
    hitTime = 0
    show('menu')
    sound.play('switch')
  }
  if (document.fullscreenEnabled) {
    get('fullscreen').hidden = false
    get('fullscreen').onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen()
        else await document.documentElement.requestFullscreen()
      } catch {
        get('fullscreen').hidden = true
      }
    }
    document.addEventListener('fullscreenchange', fullscreenAction)
  }

  canvas.addEventListener('pointerdown', event => {
    if (event.button !== 0 || !event.isPrimary) return
    event.preventDefault()
    document.activeElement?.blur()
    action()
  })
  document.addEventListener('keydown', event => {
    if (gallery.open || event.altKey || event.ctrlKey || event.metaKey) return
    if (event.code === 'Space' || event.key === ' ') {
      if (event.target instanceof HTMLButtonElement && event.target.matches(':focus-visible')) return
      event.preventDefault()
      if (!event.repeat) action()
      return
    }
    if (event.repeat) return
    if (event.code === 'KeyM') toggleSound()
    if (event.code === 'KeyP' || event.key === 'Escape') {
      if (screen === 'paused') resume()
      else pause()
    }
    if (screen === 'menu') {
      if (event.key === 'ArrowLeft') choose(-1)
      if (event.key === 'ArrowRight') choose(1)
    }
  })
  // Mouse/touch users can switch outfits or sound, then immediately fly
  // with Space. Keep focus when activating controls via the keyboard.
  document.addEventListener('click', event => {
    if (event.detail > 0) event.target.closest('button')?.blur()
  })
  window.addEventListener('blur', pause)
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
  window.addEventListener('storage', () => {
    best = Math.max(best, readRecord())
    get('best').textContent = best
    get('high').textContent = best
  })
  new ResizeObserver(() => {
    renderer.resize()
    dirty = true
  }).observe(canvas)
}

async function init() {
  await Promise.all(['rio', ...SKINS.map(s => s.id)].map(async id => {
    const image = new Image()
    image.src = `assets/${id}.${id === 'rio' ? 'png' : 'webp'}`
    await image.decode()
    images.set(id, image)
  }))
  await document.fonts.ready
  renderer = new Renderer(canvas, images.get('rio'))
  get('best').textContent = best
  setupGallery()
  choose(0)
  updateSound()
  controls()
  get('loading').hidden = true
  show('menu')
  requestAnimationFrame(frame)
}

init().catch(error => {
  get('loading').textContent = 'Falha ao carregar o jogo. Recarregue a página para tentar de novo.'
  console.error(error)
})
