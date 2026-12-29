import { timingSafeEqual } from 'node:crypto'
import { MAX_NAME, playerName } from '../public/js/score-rules.js'
import { json, readJson } from './http.js'
import { SESSION_SECONDS, telegramStore } from './telegram-store.js'

const COOKIE = '__Secure-hugatto'
const REOPEN = 'Sessão inválida ou expirada. Volte ao Telegram e toque em Jogar.'
const graphemes = new Intl.Segmenter('pt', { granularity: 'grapheme' })

function cleanName(value) {
  const text = value.normalize('NFC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/[^\p{L}\p{M}\p{N}._'’-]+/gu, ' ')
    .replace(/^[^\p{L}\p{N}]+/u, '')
  let name = ''
  // The shared rule counts UTF-16 units. Stop before a whole grapheme
  // (including supplementary letters and combining marks) would overflow.
  for (const { segment } of graphemes.segment(text)) {
    if (name.length + segment.length > MAX_NAME) break
    name += segment
  }
  return playerName(name)
}

export function telegramName({ first_name, last_name, username }) {
  const display = [first_name, last_name].filter(part => typeof part === 'string').join(' ')
  return cleanName(display) || (typeof username === 'string' && cleanName(username)) || 'Jogador Telegram'
}

export function telegramConfig(env) {
  const token = env.TELEGRAM_BOT_TOKEN
  const secret = env.TELEGRAM_WEBHOOK_SECRET
  const game = env.TELEGRAM_GAME_SHORT_NAME
  const username = env.TELEGRAM_BOT_USERNAME?.replace(/^@/, '').toLowerCase()
  if (!token && !secret && !game && !username) return null
  const origin = new URL(env.TELEGRAM_ORIGIN || 'https://hugatto.dibre.fun')
  if (!/^\d+:[\w-]+$/.test(token || '') || !/^[\w-]{1,256}$/.test(secret || '') ||
      !/^\w+$/.test(game || '') || !/^\w+$/.test(username || '') ||
      origin.protocol !== 'https:' || origin.href !== origin.origin + '/') {
    throw new Error('Configuração do Telegram inválida.')
  }
  return { token, secret, game, username, origin: origin.origin }
}

export async function botRequest(token, method, params, send = fetch) {
  const response = await send(`https://api.telegram.org/bot${token}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal: AbortSignal.timeout(4000),
    redirect: 'error',
  })
  const data = await response.json()
  if (!response.ok || data?.ok !== true) throw new Error('Falha na Bot API.')
  return data.result
}

function isCommand(message, username) {
  if (!Number.isSafeInteger(message?.chat?.id) || message.from?.is_bot || typeof message.text !== 'string' ||
      !['private', 'group', 'supergroup'].includes(message.chat.type)) return false
  const command = /^\/(?:start|jogar)(?:@(\w+))?(?:\s|$)/i.exec(message.text)
  return command && (!command[1] || command[1].toLowerCase() === username)
}

export function telegram(config, directory, board, { send, now } = {}) {
  const { token, secret, game, username, origin } = config
  const store = telegramStore(directory, token.split(':')[0], now)
  const expected = Buffer.from(secret)
  const call = (method, params) => botRequest(token, method, params, send)

  async function answer(query, updateId) {
    const { id, from, game_short_name } = query
    const reply = params => call('answerCallbackQuery', { callback_query_id: id, cache_time: 0, ...params })
    try {
      if (!store.claim(updateId)) return
      if (game_short_name === game && Number.isSafeInteger(from?.id) && from.id > 0 && !from.is_bot) {
        const code = store.launch(from.id, telegramName(from))
        // Fragments never travel in the HTTP request line or Caddy access logs.
        await reply({ url: `${origin}/telegram#code=${code}` })
        return
      }
    } catch { /* Do not log a request, a launch URL or a Bot API response. */ }
    await reply({ show_alert: true, text: 'Não foi possível abrir o Hugatto. Envie /jogar e tente novamente.' })
  }

  async function webhook(req, res) {
    const supplied = Buffer.from(req.headers['x-telegram-bot-api-secret-token'] || '')
    if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
      return json(res, 403, { error: 'Segredo inválido.' })
    }
    const update = await readJson(req, res, 64 * 1024)
    if (!update) return
    const { update_id, message, callback_query: query } = update
    if (!Number.isSafeInteger(update_id) || update_id < 0) return json(res, 400, { error: 'Update inválido.' })
    if (typeof query?.id === 'string' && query.id && typeof query.game_short_name === 'string') {
      await answer(query, update_id)
    } else if (isCommand(message, username) && store.claim(update_id)) {
      await call('sendGame', {
        chat_id: message.chat.id,
        game_short_name: game,
        message_thread_id: message.is_topic_message ? message.message_thread_id : undefined,
        reply_markup: { inline_keyboard: [[{ text: 'Jogar', callback_game: {} }]] },
      })
    }
    json(res, 200, { ok: true })
  }

  return {
    close: store.close,
    async handle(req, res, path) {
      const session = path === '/api/telegram/session'
      if (!session && path !== '/api/telegram/scores' && path !== '/api/telegram/webhook') {
        return json(res, 404, { error: 'Rota desconhecida.' })
      }
      if (req.method !== 'POST' && !(session && req.method === 'GET')) {
        res.setHeader('Allow', session ? 'GET, POST' : 'POST')
        return json(res, 405, { error: 'Método inválido.' })
      }
      if (path === '/api/telegram/webhook') return webhook(req, res)
      if (req.headers.origin && req.headers.origin !== origin) return json(res, 403, { error: 'Origem inválida.' })
      const body = req.method === 'POST' && await readJson(req, res)
      if (req.method === 'POST' && !body) return
      if (session && body) {
        const result = store.exchange(body.code)
        if (!result) return json(res, 401, { error: REOPEN })
        res.setHeader('Set-Cookie', `${COOKIE}=${result.cookie}; Path=/api/telegram; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`)
        return json(res, 200, { name: result.name })
      }
      const cookie = req.headers.cookie?.split(';').map(part => part.trim())
        .find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)
      const player = store.session(cookie)
      if (!player) return json(res, 401, { error: REOPEN })
      if (session) return json(res, 200, { name: player.name })
      board.submit(res, body, player.name)
    },
  }
}
