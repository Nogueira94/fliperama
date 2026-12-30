import { DIFFICULTIES, TOP, playerName, validGoals } from './score-rules.js'
import { api, reopen } from './telegram.js'

const get = id => document.getElementById(id)
const status = get('rank-status')
const feedback = get('res-rank')
const retry = get('retry')
let currentRun
let revision = 0
let mode = 'cpu'

const DUEL = ['wins', 'draws', 'losses', 'goals', 'balance']
const modes = {
  cpu: {
    path: 'telegram/scores',
    valid: row => validGoals(row.best) && DIFFICULTIES.every(level => Number.isSafeInteger(row.wins?.[level])),
    cells: ({ name, best, wins }) => [name, best, ...DIFFICULTIES.map(level => wins[level])],
    empty: 'Ninguém balançou a rede ainda. Jogue uma partida e abra a contagem.',
  },
  duels: {
    path: 'telegram/duels',
    valid: row => DUEL.every(key => Number.isSafeInteger(row[key])),
    cells: row => [row.name, ...DUEL.map(key => key === 'balance' && row[key] > 0 ? '+' + row[key] : row[key])],
    empty: 'Nenhum duelo ainda. Abra uma sala e chame alguém do chat.',
  },
}

async function request(entry, { path, valid } = modes.cpu) {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)
  try {
    const response = await fetch(new URL(path, api), {
      signal: controller.signal,
      method: entry ? 'POST' : 'GET',
      headers: entry ? { 'Content-Type': 'application/json' } : {},
      body: entry && JSON.stringify(entry),
      keepalive: !!entry,
    })
    if (response.status === 401) throw new Error(reopen)
    if (!response.ok) throw new Error('Placar indisponível')
    const data = await response.json()
    if (!Array.isArray(data?.scores) || data.scores.length > TOP || !data.scores.every(row => playerName(row?.name) && valid(row)) ||
        (entry && !(validGoals(data.player?.best) && Number.isSafeInteger(data.player.position)))) {
      throw new Error('Resposta inválida')
    }
    return data
  } finally {
    clearTimeout(timeout)
  }
}

// Names can repeat, so the server says which line is yours.
function render({ scores, player: own }, { cells, empty }) {
  const body = get('rank-' + mode)
  body.replaceChildren()
  for (const [index, line] of scores.entries()) {
    const row = document.createElement('tr')
    for (const value of [index + 1, ...cells(line)]) {
      const cell = document.createElement('td')
      cell.textContent = value
      row.append(cell)
    }
    if (own?.position === index + 1) row.className = 'me'
    body.append(row)
  }
  get('rank-box').hidden = !scores.length
  status.hidden = !!scores.length
  status.textContent = scores.length ? '' : empty
}

export async function refreshRanking() {
  const version = ++revision
  get('rank-box').hidden = true
  status.hidden = false
  status.textContent = 'Carregando artilheiros…'
  const shown = modes[mode]
  try {
    const data = await request(undefined, shown)
    if (version === revision) render(data, shown)
  } catch (error) {
    if (version === revision) status.textContent = error.message === reopen ? reopen : 'Não foi possível carregar o ranking. Verifique a conexão e toque em Atualizar.'
  }
}

async function send(entry) {
  feedback.textContent = 'Salvando no ranking…'
  retry.hidden = true
  try {
    const { player } = await request(entry)
    if (entry !== currentRun) return
    const goals = player.best + (player.best === 1 ? ' gol' : ' gols')
    feedback.textContent = `${player.record ? 'Novo recorde' : 'Seu recorde'}: ${goals}. Posição no ranking: ${player.position}.`
  } catch (error) {
    if (entry !== currentRun) return
    feedback.textContent = error.message === reopen ? reopen : 'Sem conexão com o ranking.'
    retry.hidden = false
  }
}

export function saveResult({ goals, conceded, difficulty }) {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const run = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
  currentRun = { run, goals, conceded, difficulty }
  send(currentRun)
}

// A late answer from the previous match must not show up in the next result.
export function resetResult() {
  currentRun = undefined
}

// Which table opens next: against the machine or between players.
export function pickRanking(name) {
  mode = name
  for (const key of Object.keys(modes)) {
    get('tab-' + key).checked = key === name
    for (const node of document.querySelectorAll(`[data-rank=${key}]`)) node.hidden = key !== name
  }
}

export function setupLeaderboard() {
  for (const key of Object.keys(modes)) {
    get('tab-' + key).onchange = () => {
      pickRanking(key)
      refreshRanking()
    }
  }
  pickRanking(mode)

  get('refresh').onclick = () => refreshRanking()
  retry.onclick = () => send(currentRun)
}
