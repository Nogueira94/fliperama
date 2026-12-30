import { json, readJson } from '../../server/http.js'
import { SESSION_SECONDS } from '../../server/telegram-store.js'
import { gameOrigins } from '../../server/telegram.js'
import { MAX_NAME, playerName } from './public/js/score-rules.js'

const INVITE_MS = 10 * 60_000
const COOKIE = '__Secure-vestiario'
const REOPEN = 'Sessão inválida ou expirada. Volte ao Telegram e toque em Jogar.'
const graphemes = new Intl.Segmenter('pt', { granularity: 'grapheme' })

function cleanName(value) {
  const text = value.normalize('NFC')
    .replace(/\p{Default_Ignorable_Code_Point}/gu, '')
    .replace(/[^\p{L}\p{M}\p{N}._'’-]+/gu, ' ')
    .replace(/^[^\p{L}\p{N}]+/u, '')
  let name = ''
  // The shared rule counts UTF-16 units. Stop before a whole grapheme would overflow.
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

export function vestiarioTelegram({ mount, env, config, sessions, board, rooms }) {
  const { origin, hosts, allows } = gameOrigins('vestiario', env.VESTIARIO_ORIGIN || config.origin)

  // Who opened an invitation link and has not pressed Jogar yet: account → room.
  const invites = new Map()
  function invitation(id) {
    const { code, until } = invites.get(id) ?? {}
    invites.delete(id)
    // Going back to your own room comes first.
    return rooms.codeOf(String(id)) ?? (until > Date.now() ? code : undefined)
  }

  function account(req) {
    const cookie = req.headers.cookie?.split(';').map(part => part.trim())
      .find(part => part.startsWith(COOKIE + '='))?.slice(COOKIE.length + 1)
    return sessions.session(cookie)
  }

  return {
    hosts,
    // WebSockets skip CORS, so a missing or foreign Origin is refused before the cookie counts.
    player: req => req.headers.origin && allows(req) ? account(req) : undefined,
    entry: {
      // The Fliperama bot forwards by this name. It must match the one in BotFather.
      command: 'vestiario',
      gameShortName: 'vestiario',
      launch(from) {
        const code = sessions.launch(from.id, telegramName(from))
        const room = invitation(from.id)
        // The fragment stays out of HTTP requests and proxy logs.
        return `${origin}${mount}/telegram#code=${code}${room ? '&sala=' + room : ''}`
      },
      // t.me/<bot>?start=vestiario-<sala>. The card that follows opens in that room.
      started(from, detail) {
        if (!Number.isSafeInteger(from?.id) || !/^[a-f0-9]{12}$/.test(detail)) return
        for (const [id, { until }] of invites) if (until <= Date.now()) invites.delete(id)
        invites.set(from.id, { code: detail, until: Date.now() + INVITE_MS })
      },
    },
    async handle(req, res, path, prefix) {
      const session = path === '/api/telegram/session'
      const duels = path === '/api/telegram/duels'
      // Only the server records online matches.
      const open = path === '/api/telegram/rooms'
      const methods = duels || open ? ['GET'] : ['GET', 'POST']
      if (!methods.includes(req.method)) {
        res.setHeader('Allow', methods.join(', '))
        return json(res, 405, { error: 'Método inválido.' })
      }
      if (!allows(req)) return json(res, 403, { error: 'Origem inválida.' })
      const body = req.method === 'POST' && await readJson(req, res)
      if (req.method === 'POST' && !body) return
      if (session && body) {
        const result = sessions.exchange(body.code)
        if (!result) return json(res, 401, { error: REOPEN })
        res.setHeader('Set-Cookie', `${COOKIE}=${result.cookie}; Path=${prefix}/api/telegram; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`)
        return json(res, 200, { name: result.name })
      }
      const player = account(req)
      if (!player) return json(res, 401, { error: REOPEN })
      if (session) return json(res, 200, { name: player.name })
      if (open) return json(res, 200, { waiting: rooms.waiting(String(player.user_id)) })
      if (duels) return board.ownDuels(res, player.user_id)
      if (!body) return board.own(res, player.user_id)
      board.submit(res, body, player.name, player.user_id)
    },
  }
}
