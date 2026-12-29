import { RULES } from './game.js'

// The focus is the horizontal position of a landmark in the original 3:1 art.
// In portrait, pan across that part of the panorama instead of its empty center.
export const SCENES = [
  { id: 'rio', label: 'Rio de Janeiro', focus: .12, water: true },
  { id: 'unb', label: 'UnB', focus: .36, water: true },
  { id: 'itau', label: 'Itaú', focus: .19, sky: ['#5199ef', '#88d5ff', '#fff0bd', '#ffbc87'] },
  { id: 'maracana', label: 'Maracanã', focus: .5, sky: ['#736fde', '#ff9890', '#ffe69a', '#fff8d0'] },
  { id: 'hugos-mansion', label: 'Mansão do Hugo', focus: .44, water: true },
  { id: 'quarto', label: 'Quarto', focus: .72, sky: ['#8889ed', '#fcc1ae', '#ffedca', '#fff0df'] },
  { id: 'podcast', label: 'Podcast', focus: .635, sky: ['#30265e', '#796bc6', '#e886a6', '#ffca95'] },
]

export function sceneForLevel(level) {
  return SCENES[(level - 1) % SCENES.length]
}

export function panoramaFrame(scene, width, travel) {
  const w = Math.min(3 * RULES.floor, Math.max(1260, width + 126))
  const h = w / 3
  const extra = Math.max(0, w - width)
  const pan = Math.min(126, extra)
  const middle = Math.max(pan / 2, Math.min(extra - pan / 2, w * scene.focus - width / 2))
  const progress = Math.min(1, travel / (RULES.spacing * RULES.gatesPerLevel))
  const x = width > w ? (width - w) / 2 : -middle + (.5 - progress) * pan
  return { x, w, h }
}
